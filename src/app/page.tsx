import { query, queryOne } from "@/lib/db";
import { getLastWhuDate } from "@/lib/queries";
import {
  fmtInt,
  resolvePeriod,
  todayISO,
  type PeriodMode,
} from "@/lib/format";
import { PeriodFilter } from "@/components/PeriodFilter";
import { AnimatedPct } from "@/components/AnimatedPct";
import { WhuTrendChart, RecapBarChart, SdaInOutChart, MiniBarChart } from "@/components/LazyCharts";
import type { TrendPoint } from "@/components/WhuTrendChart";
import type { RecapDatum } from "@/components/RecapBarChart";
import type { BarDatum, SdaGroup } from "@/components/PlanInOutCharts";
import { Stat, pctClass } from "@/components/Stat";
import { Info } from "@/components/Tooltip";

type SP = Record<string, string | string[] | undefined>;
const s = (v: string | string[] | undefined): string | undefined =>
  Array.isArray(v) ? v[0] : v;

type WhRow = {
  date: string;
  warehouse_id: number;
  warehouse_code: string;
  warehouse_name: string;
  grp: string | null;
  sort_order: number | null;
  total_in_loc: string;
  total_floor: string;
  total_empty: string;
  total_whu: string;
  total_capacity: string | null;
  pallet_kosong: string | null;
  pallet_rusak: string | null;
};

type LocRow = {
  location_code: string;
  warehouse_code: string;
  warehouse_name: string;
  capacity_value: string | null;
  in_loc: string | null;
  floor: string | null;
  empty_loc: string | null;
  total: string;
  pct: string | null;
};

const GRP_ORDER = ["Dry", "Frozen", "AC", "Platinum", "SB3"];

export default async function DashboardPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const mode = (s(sp.mode) ?? "daily") as PeriodMode;
  const anchor = s(sp.anchor) ?? (await getLastWhuDate()) ?? todayISO();
  const period = resolvePeriod(mode, anchor, s(sp.from), s(sp.to));

  const series = await query<{ date: string; whu: string; cap: string | null }>(
    `SELECT to_char(date,'YYYY-MM-DD') AS date,
            SUM(total_whu) AS whu,
            SUM(total_capacity) AS cap
       FROM v_warehouse_capacity
      WHERE date BETWEEN $1 AND $2
      GROUP BY date ORDER BY date`,
    [period.from, period.to],
  );

  const latest = await queryOne<{ date: string }>(
    `SELECT to_char(GREATEST(
              COALESCE((SELECT MAX(date) FROM whu_daily WHERE date BETWEEN $1 AND $2), '1900-01-01'),
              (SELECT MIN(date) FROM whu_daily)
            ),'YYYY-MM-DD') AS date`,
    [period.from, period.to],
  );
  const latestDate = latest?.date ?? anchor;

  const perWh = await query<WhRow>(
    `SELECT * FROM v_warehouse_capacity WHERE date = $1 ORDER BY sort_order NULLS LAST`,
    [latestDate],
  );
  const locs = await query<LocRow>(
    `SELECT location_code, warehouse_code, warehouse_name, capacity_value,
            in_loc, floor, empty_loc, total, pct
       FROM v_whu_location WHERE date = $1
      ORDER BY warehouse_id, location_code`,
    [latestDate],
  );

  // Kartu ringkas per kelompok gudang
  const groups = GRP_ORDER.map((g) => {
    const rows = perWh.filter((r) => r.grp === g);
    const whu = rows.reduce((a, r) => a + Number(r.total_whu || 0), 0);
    const cap = rows.reduce((a, r) => a + Number(r.total_capacity || 0), 0);
    return { grp: g, whu, cap, pct: cap > 0 ? whu / cap : null };
  });

  const others = perWh.filter((r) => !GRP_ORDER.includes(r.grp ?? ""));
  const trend: TrendPoint[] = series.map((r) => ({
    date: r.date.slice(5),
    whu: Number(r.whu || 0),
    capacity: Number(r.cap || 0),
  }));

  // ---- Recap kapasitas per lokasi (mengikuti susunan Excel) ----
  const capRow = (label: string, codes: string[]) => {
    let pp = 0;
    let whu = 0;
    for (const c of codes) {
      const l = locs.find((x) => x.location_code === c);
      if (l) {
        pp += Number(l.capacity_value || 0);
        whu += Number(l.total || 0);
      }
    }
    return { label, pp, whu, sisa: pp - whu, pct: pp > 0 ? whu / pp : null };
  };
  const recapRows = [
    capRow("DRY", ["DRY_AB"]),
    capRow("FROZEN CS1", ["CS1"]),
    capRow("FROZEN CS2", ["CS2"]),
    capRow("FROZEN CS3", ["CS3"]),
    capRow("AC", ["PREGEL", "COKLAT"]),
    capRow("PLATINUM", ["F11", "F12", "F15"]),
    capRow("SB3", ["E42", "E43"]),
  ];
  const chartData: RecapDatum[] = recapRows.map((r) => ({ name: r.label, pp: r.pp, whu: r.whu }));

  // ---- Recap Plan Incoming & Outgoing per gudang ----
  const PLAN_GRPS = ["Dry", "Frozen", "Platinum", "SB3"];
  const GRP_LABEL: Record<string, string> = {
    Dry: "DRY",
    Frozen: "FROZEN",
    Platinum: "PLATINUM",
    SB3: "SB3",
  };
  const planRaw = await query<{
    grp: string;
    skl: string | null;
    lokal: string | null;
    imp: string | null;
    lansir: string | null;
    ib: string | null;
    lp: string | null;
    olansir: string | null;
  }>(
    `SELECT w.grp,
            SUM(h.plan_in_skl) AS skl, SUM(h.plan_in_lokal) AS lokal,
            SUM(h.plan_in_import) AS imp, SUM(h.plan_in_lansir) AS lansir,
            SUM(h.plan_out_interbranch) AS ib, SUM(h.plan_out_lp) AS lp,
            SUM(h.plan_out_lansir) AS olansir
       FROM whu_daily h JOIN warehouse w ON w.id = h.warehouse_id
      WHERE h.date BETWEEN $1 AND $2 AND w.grp = ANY($3::text[])
      GROUP BY w.grp`,
    [period.from, period.to, PLAN_GRPS],
  );
  const num = (v: unknown) => Number(v ?? 0) || 0;
  const planRows = PLAN_GRPS.map((g) => {
    const r = planRaw.find((x) => x.grp === g);
    const inTotal = num(r?.skl) + num(r?.lokal) + num(r?.imp) + num(r?.lansir);
    const outTotal = num(r?.ib) + num(r?.lp) + num(r?.olansir);
    return {
      grp: GRP_LABEL[g] ?? g,
      skl: num(r?.skl),
      lokal: num(r?.lokal),
      imp: num(r?.imp),
      lansir: num(r?.lansir),
      inTotal,
      ib: num(r?.ib),
      lp: num(r?.lp),
      olansir: num(r?.olansir),
      outTotal,
      inOut: inTotal - outTotal,
    };
  });
  const planGrandIn = planRows.reduce((a, r) => a + r.inTotal, 0);
  const planGrandOut = planRows.reduce((a, r) => a + r.outTotal, 0);

  // ---- Data grafik Plan In/Out per gudang (warna per gudang) ----
  const GCOLOR: Record<string, string> = {
    DRY: "#ED7D31",
    FROZEN: "#2E75B6",
    PLATINUM: "#70AD47",
    SB3: "#E53935",
  };
  const grp = (label: string) => planRows.find((r) => r.grp === label);
  const dry = grp("DRY");
  const frz = grp("FROZEN");
  const plt = grp("PLATINUM");
  const sb3 = grp("SB3");
  const bd = (name: string, value: number | undefined, color: string): BarDatum => ({
    name,
    value: value ?? 0,
    color,
  });
  const sdaGroups: SdaGroup[] = [
    { name: "DRY", color: GCOLOR.DRY, in: dry?.inTotal ?? 0, out: dry?.outTotal ?? 0 },
    { name: "FROZEN", color: GCOLOR.FROZEN, in: frz?.inTotal ?? 0, out: frz?.outTotal ?? 0 },
    { name: "PLATINUM", color: GCOLOR.PLATINUM, in: plt?.inTotal ?? 0, out: plt?.outTotal ?? 0 },
    { name: "SB3", color: GCOLOR.SB3, in: sb3?.inTotal ?? 0, out: sb3?.outTotal ?? 0 },
  ];
  const inCharts = [
    {
      title: "TOTAL INCOMING DRY",
      data: [
        bd("DRY SKL", dry?.skl, GCOLOR.DRY),
        bd("DRY LOKAL", dry?.lokal, GCOLOR.DRY),
        bd("DRY IMPOR", dry?.imp, GCOLOR.DRY),
      ],
    },
    {
      title: "TOTAL INCOMING FROZEN",
      data: [
        bd("FROZEN LOKAL", frz?.lokal, GCOLOR.FROZEN),
        bd("FROZEN IMPOR", frz?.imp, GCOLOR.FROZEN),
        bd("FROZEN LANSIR", frz?.lansir, GCOLOR.FROZEN),
      ],
    },
    {
      title: "TOTAL INCOMING PLATINUM",
      data: [bd("LOKAL", plt?.lokal, GCOLOR.PLATINUM), bd("IMPOR", plt?.imp, GCOLOR.PLATINUM)],
    },
    {
      title: "TOTAL INCOMING SB3",
      data: [bd("LOKAL", sb3?.lokal, GCOLOR.SB3), bd("IMPOR", sb3?.imp, GCOLOR.SB3)],
    },
  ];
  const outCharts = [
    {
      title: "TOTAL OUTGOING DRY",
      data: [bd("DRY INTERBRANCH", dry?.ib, GCOLOR.DRY), bd("DRY LP", dry?.lp, GCOLOR.DRY)],
    },
    {
      title: "TOTAL OUTGOING FROZEN",
      data: [
        bd("FROZEN INTERBRANCH", frz?.ib, GCOLOR.FROZEN),
        bd("FROZEN LP", frz?.lp, GCOLOR.FROZEN),
        bd("FROZEN LANSIR", frz?.olansir, GCOLOR.FROZEN),
      ],
    },
    {
      title: "TOTAL OUTGOING PLATINUM",
      data: [bd("INTERBRANCH", plt?.ib, GCOLOR.PLATINUM), bd("LP", plt?.lp, GCOLOR.PLATINUM)],
    },
    {
      title: "TOTAL OUTGOING SB3",
      data: [bd("INTERBRANCH", sb3?.ib, GCOLOR.SB3), bd("LP", sb3?.lp, GCOLOR.SB3)],
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Dashboard Kapasitas Gudang</h1>
          <p className="text-sm text-slate-500">
            Ringkasan WHU &amp; kapasitas per gudang ·{" "}
            <span className="font-medium text-slate-700">{period.label}</span> · data {latestDate}
          </p>
        </div>
        <PeriodFilter mode={mode} anchor={anchor} from={period.from} to={period.to} />
      </header>

      {/* Legenda warna */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
        <span>Aturan warna kapasitas:</span>
        <span className="rounded px-2 py-0.5 cell-ok">&lt; 90% aman</span>
        <span className="rounded px-2 py-0.5 cell-warn">90% – 99% waspada</span>
        <span className="rounded px-2 py-0.5 cell-danger">&gt; 99% penuh</span>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {groups.map((g) => (
          <Stat
            key={g.grp}
            label={`Gudang ${g.grp}`}
            value={<AnimatedPct value={g.pct} />}
            sub={`${fmtInt(g.whu)} / ${fmtInt(g.cap)} palet`}
            pct={g.pct}
          />
        ))}
      </section>

      <section className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800">Tren Total WHU vs Kapasitas</h2>
          <span className="text-[11px] text-slate-400">garis putus = kapasitas acuan</span>
        </div>
        <WhuTrendChart key={`trend-${period.from}-${period.to}`} data={trend} />
      </section>

      {/* Grafik Kapasitas vs WHU + Recap kapasitas (susunan Excel) */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-800">
              Grafik Kapasitas vs WHU per Lokasi{" "}
              <span className="text-[11px] font-normal text-slate-400">{latestDate}</span>
            </h2>
            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-slate-300" />
                Total PP
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-blue-600" />
                WHU
              </span>
            </div>
          </div>
          <RecapBarChart key={`recap-${latestDate}`} data={chartData} />
        </div>

        <div className="card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-3">
            <h2 className="text-sm font-bold text-slate-800">Recap Kapasitas</h2>
            <p className="text-[11px] text-slate-500">TOTAL PP · WHU · SISA LOC · %</p>
          </div>
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Lokasi</th>
                <th className="text-right">TOTAL PP</th>
                <th className="text-right">WHU</th>
                <th className="text-right">
                  SISA LOC <Info text="Total PP − WHU (lokasi yang masih kosong)." />
                </th>
                <th className="text-right">%</th>
              </tr>
            </thead>
            <tbody>
              {recapRows.map((r) => (
                <tr key={r.label}>
                  <td className="font-semibold text-slate-800">{r.label}</td>
                  <td className="text-right">{r.pp > 0 ? fmtInt(r.pp) : "—"}</td>
                  <td className="text-right">{fmtInt(r.whu)}</td>
                  <td className={`text-right ${r.sisa < 0 ? "text-rose-600" : ""}`}>{fmtInt(r.sisa)}</td>
                  <td className="text-right">
                    <span className={`rounded px-2 py-0.5 ${pctClass(r.pct)}`}>
                      <AnimatedPct value={r.pct} from={r.pct ?? 0} />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Recap Plan Incoming & Outgoing per gudang (susunan Excel) */}
      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3">
          <h2 className="text-sm font-bold text-slate-800">
            RECAP — Plan Incoming &amp; Outgoing{" "}
            <span className="text-[11px] font-normal text-slate-400">akumulasi {period.label}</span>
          </h2>
        </div>
        <div className="overflow-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th rowSpan={2} className="align-bottom">Gudang</th>
                <th colSpan={5} className="recap-inc text-center text-emerald-800">Plan Incoming</th>
                <th colSpan={4} className="recap-out border-l-2 border-slate-300 text-center text-rose-800">Plan Outgoing</th>
                <th rowSpan={2} className="border-l-2 border-slate-300 text-center align-bottom">In − Out</th>
              </tr>
              <tr>
                <th className="recap-inc text-center">SKL</th>
                <th className="recap-inc text-center">Lokal</th>
                <th className="recap-inc text-center">Impor</th>
                <th className="recap-inc text-center">Lansir</th>
                <th className="recap-inc text-center">Total In</th>
                <th className="recap-out border-l-2 border-slate-300 text-center">Interbranch</th>
                <th className="recap-out text-center">LP</th>
                <th className="recap-out text-center">Lansir</th>
                <th className="recap-out text-center">Total Out</th>
              </tr>
            </thead>
            <tbody>
              {planRows.map((r) => (
                <tr key={r.grp}>
                  <td className="font-semibold text-slate-800">{r.grp}</td>
                  <td className="recap-inc text-center">{fmtInt(r.skl)}</td>
                  <td className="recap-inc text-center">{fmtInt(r.lokal)}</td>
                  <td className="recap-inc text-center">{fmtInt(r.imp)}</td>
                  <td className="recap-inc text-center">{fmtInt(r.lansir)}</td>
                  <td className="recap-inc text-center font-semibold txt-inc">{fmtInt(r.inTotal)}</td>
                  <td className="recap-out border-l-2 border-slate-300 text-center">{fmtInt(r.ib)}</td>
                  <td className="recap-out text-center">{fmtInt(r.lp)}</td>
                  <td className="recap-out text-center">{fmtInt(r.olansir)}</td>
                  <td className="recap-out text-center font-semibold txt-out">{fmtInt(r.outTotal)}</td>
                  <td className={`border-l-2 border-slate-300 text-center font-semibold ${r.inOut >= 0 ? "txt-inc" : "txt-out"}`}>
                    {fmtInt(r.inOut)}
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-50 font-semibold">
                <td>TOTAL</td>
                <td colSpan={4} className="recap-inc" />
                <td className="recap-inc text-center txt-inc">{fmtInt(planGrandIn)}</td>
                <td colSpan={3} className="recap-out border-l-2 border-slate-300" />
                <td className="recap-out text-center txt-out">{fmtInt(planGrandOut)}</td>
                <td className={`border-l-2 border-slate-300 text-center ${planGrandIn - planGrandOut >= 0 ? "txt-inc" : "txt-out"}`}>
                  {fmtInt(planGrandIn - planGrandOut)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Grafik Plan Incoming & Outgoing (susunan Excel) */}
      <section className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800">
            TOTAL IN-OUT WH SDA{" "}
            <span className="text-[11px] font-normal text-slate-400">akumulasi {period.label}</span>
          </h2>
          <span className="text-[11px] text-slate-400">
            Total In{" "}
            <span className="font-semibold text-emerald-600">{fmtInt(planGrandIn)}</span> · Out{" "}
            <span className="font-semibold text-rose-600">{fmtInt(planGrandOut)}</span>
          </span>
        </div>
        <SdaInOutChart key={`sda-${period.from}-${period.to}`} data={sdaGroups} />
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {inCharts.map((c) => (
          <MiniBarChart key={`in-${c.title}-${period.from}-${period.to}`} title={c.title} data={c.data} />
        ))}
        {outCharts.map((c) => (
          <MiniBarChart key={`out-${c.title}-${period.from}-${period.to}`} title={c.title} data={c.data} />
        ))}
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3">
          <h2 className="text-sm font-bold text-slate-800">Rincian per Lokasi · {latestDate}</h2>
        </div>
        <div className="max-h-[460px] overflow-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Gudang</th>
                <th>Lokasi</th>
                <th className="text-right">Kapasitas</th>
                <th className="text-right">In Loc</th>
                <th className="text-right">Floor</th>
                <th className="text-right">Empty Loc</th>
                <th className="text-right">Total</th>
                <th className="text-right">%</th>
              </tr>
            </thead>
            <tbody>
              {locs.map((r) => {
                const pct = r.pct === null ? null : Number(r.pct);
                return (
                  <tr key={`${r.warehouse_code}-${r.location_code}`}>
                    <td>{r.warehouse_name}</td>
                    <td className="font-mono text-xs">{r.location_code}</td>
                    <td className="text-right">{r.capacity_value ? fmtInt(r.capacity_value) : "-"}</td>
                    <td className="text-right">{fmtInt(r.in_loc)}</td>
                    <td className="text-right">{fmtInt(r.floor)}</td>
                    <td className="text-right">{fmtInt(r.empty_loc)}</td>
                    <td className="text-right font-semibold">{fmtInt(r.total)}</td>
                    <td className={`text-right ${pct === null ? "cell-off" : ""}`}>
                      <span className={pctClass(pct)}>
                        <AnimatedPct value={pct} from={pct ?? 0} empty="-" />
                      </span>
                    </td>
                  </tr>
                );
              })}
              {!locs.length && (
                <tr>
                  <td colSpan={8} className="p-4 text-center text-slate-400">
                    Belum ada data WHU untuk tanggal {latestDate}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {others.length > 0 && (
        <section className="card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-3">
            <h2 className="text-sm font-bold text-slate-800">Gudang Lain (tanpa acuan kapasitas)</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="tbl">
            <thead>
              <tr>
                <th>Gudang</th>
                <th className="text-right">In Loc</th>
                <th className="text-right">Floor</th>
                <th className="text-right">Empty</th>
                <th className="text-right">Total</th>
                <th className="text-right">Palet Kosong</th>
                <th className="text-right">Palet Rusak</th>
              </tr>
            </thead>
            <tbody>
              {others.map((r) => (
                <tr key={r.warehouse_id}>
                  <td>{r.warehouse_name}</td>
                  <td className="text-right">{fmtInt(r.total_in_loc)}</td>
                  <td className="text-right">{fmtInt(r.total_floor)}</td>
                  <td className="text-right">{fmtInt(r.total_empty)}</td>
                  <td className="text-right font-semibold">{fmtInt(r.total_whu)}</td>
                  <td className="text-right">{fmtInt(r.pallet_kosong)}</td>
                  <td className="text-right">{fmtInt(r.pallet_rusak)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </section>
      )}
    </div>
  );
}
