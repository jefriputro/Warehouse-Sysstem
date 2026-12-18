import { query, queryOne } from "@/lib/db";
import { getLastWhuDate } from "@/lib/queries";
import {
  fmt,
  fmtInt,
  fmtFixed,
  fmtDate,
  resolvePeriod,
  todayISO,
  type PeriodMode,
} from "@/lib/format";
import { PeriodFilter } from "@/components/PeriodFilter";
import { AutoRefresh } from "@/components/AutoRefresh";
import { AnimatedPct } from "@/components/AnimatedPct";
import { pctClass } from "@/components/Stat";
import { Info } from "@/components/Tooltip";
import { MonthlyWhuPanels, whColor, whShort, type WhuPanel } from "@/components/MonthlyWhuPanels";
import { MonthlyWhuChart } from "@/components/LazyCharts";
import type { WhuSeries, WhuPoint } from "@/components/MonthlyWhuChart";

type SP = Record<string, string | string[] | undefined>;
const s = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const n = (v: unknown) => Number(v ?? 0) || 0;

type RecapRow = {
  warehouse_name: string;
  grp: string | null;
  sort_order: number | null;
  total_whu: string;
  total_capacity: string | null;
  total_in_loc: string;
  total_floor: string;
  total_empty: string;
  plan_in_skl: string | null;
  plan_in_lokal: string | null;
  plan_in_import: string | null;
  plan_in_lansir: string | null;
  plan_out_interbranch: string | null;
  plan_out_lp: string | null;
  plan_out_lansir: string | null;
};

export default async function RecapPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const mode = (s(sp.mode) ?? "monthly") as PeriodMode;
  const anchor = s(sp.anchor) ?? (await getLastWhuDate()) ?? todayISO();
  const period = resolvePeriod(mode, anchor, s(sp.from), s(sp.to));

  // 1) Total Incoming (barang masuk) pada periode
  const inTot = await queryOne<{ n: string; qty: string | null; real: string | null; unreg: string }>(
    `SELECT COUNT(*) AS n, SUM(qty) AS qty,
            SUM(jumlah_pallet) AS real,
            COUNT(*) FILTER (WHERE qty_per_pallet IS NULL) AS unreg
       FROM incoming WHERE date BETWEEN $1 AND $2`,
    [period.from, period.to],
  );

  // 2) Total Outgoing (barang keluar) pada periode
  const outTot = await queryOne<{
    n: string;
    ship: string | null;
    real: string | null;
  }>(
    `SELECT COUNT(*) AS n, SUM(ship_qty) AS ship,
            SUM(qty_pallet) AS real
       FROM outgoing WHERE date BETWEEN $1 AND $2`,
    [period.from, period.to],
  );

  // 3) Tanggal WHU terakhir YANG BERISI DATA dalam periode (snapshot kapasitas).
  //    Baris template kosong di akhir periode (mis. tanggal mendatang) tidak dihitung:
  //    ditandai dengan floor & empty_loc yang masih NULL.
  const snap = await queryOne<{ date: string | null }>(
    `SELECT to_char(MAX(date),'YYYY-MM-DD') AS date
       FROM whu_daily
      WHERE date BETWEEN $1 AND $2
        AND (floor IS NOT NULL OR empty_loc IS NOT NULL)`,
    [period.from, period.to],
  );
  const snapDate = snap?.date ?? null;

  // 4) Ringkasan per kategori (snapshot) — memakai sumber yang sama dengan panel/grafik
  //    (kapasitas dari capacity_config, WHU dari sheet "Whu") agar kedua tabel selalu konsisten.
  const summary = await query<{
    warehouse_code: string;
    warehouse_name: string;
    total_pp: string | null;
    whu: string | null;
    sisa_loc: string | null;
    pct: string | null;
  }>(
    `SELECT warehouse_code, warehouse_name,
            total_capacity AS total_pp, total_whu AS whu,
            (total_capacity - total_whu) AS sisa_loc,
            CASE WHEN COALESCE(total_capacity, 0) > 0
                 THEN total_whu::numeric / total_capacity END AS pct
       FROM v_warehouse_capacity
      WHERE date = $1
      ORDER BY sort_order NULLS LAST, warehouse_code`,
    [snapDate],
  );

  // 5) Recap per gudang: snapshot WHU + akumulasi Plan In/Out selama periode
  const perWh = await query<RecapRow>(
    `SELECT v.warehouse_name, v.grp, v.sort_order,
            v.total_whu, v.total_capacity, v.total_in_loc, v.total_floor, v.total_empty,
            p.plan_in_skl, p.plan_in_lokal, p.plan_in_import, p.plan_in_lansir,
            p.plan_out_interbranch, p.plan_out_lp, p.plan_out_lansir
       FROM v_warehouse_capacity v
       LEFT JOIN (
            SELECT warehouse_id,
                   SUM(plan_in_skl) AS plan_in_skl, SUM(plan_in_lokal) AS plan_in_lokal,
                   SUM(plan_in_import) AS plan_in_import, SUM(plan_in_lansir) AS plan_in_lansir,
                   SUM(plan_out_interbranch) AS plan_out_interbranch,
                   SUM(plan_out_lp) AS plan_out_lp, SUM(plan_out_lansir) AS plan_out_lansir
              FROM whu_daily WHERE date BETWEEN $1 AND $2 GROUP BY warehouse_id
       ) p ON p.warehouse_id = v.warehouse_id
      WHERE v.date = $2
      ORDER BY v.sort_order NULLS LAST`,
    [period.from, snapDate],
  );

  // 5b) WHU harian per gudang sepanjang periode (untuk tampilan bulanan + rata-rata).
  //     Hanya tanggal yang berisi data nyata; baris template kosong (tanggal mendatang) diabaikan
  //     agar rata-rata & tren tidak terdistorsi nilai 0.
  const whuDaily = await query<{
    date: string;
    warehouse_id: number;
    warehouse_code: string;
    warehouse_name: string;
    grp: string | null;
    total_capacity: string | null;
    total_whu: string | null;
  }>(
    `SELECT to_char(v.date,'YYYY-MM-DD') AS date, v.warehouse_id, v.warehouse_code, v.warehouse_name, v.grp,
            v.total_capacity, v.total_whu
       FROM v_warehouse_capacity v
      WHERE v.date BETWEEN $1 AND $2
        AND EXISTS (
              SELECT 1 FROM whu_daily w
               WHERE w.date = v.date AND (w.floor IS NOT NULL OR w.empty_loc IS NOT NULL)
            )
      ORDER BY v.sort_order NULLS LAST, v.warehouse_id, v.date`,
    [period.from, period.to],
  );

  // Susun per gudang: baris harian + ringkasan rata-rata
  const panelMap = new Map<string, WhuPanel>();
  for (const r of whuDaily) {
    const cap = n(r.total_capacity);
    const whu = n(r.total_whu);
    const day = { date: r.date, cap, whu, sisa: cap - whu, pct: cap > 0 ? whu / cap : null };
    let panel = panelMap.get(r.warehouse_code);
    if (!panel) {
      panel = {
        code: r.warehouse_code,
        name: r.warehouse_name,
        grp: r.grp,
        days: [],
        avgCap: 0,
        avgWhu: 0,
        avgSisa: 0,
        avgPct: null,
        peakPct: null,
        minPct: null,
      };
      panelMap.set(r.warehouse_code, panel);
    }
    panel.days.push(day);
  }
  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  for (const panel of panelMap.values()) {
    const caps = panel.days.map((d) => d.cap);
    const whus = panel.days.map((d) => d.whu);
    const sisas = panel.days.map((d) => d.sisa);
    const pcts = panel.days.map((d) => d.pct).filter((v): v is number => v !== null);
    panel.avgCap = mean(caps);
    panel.avgWhu = mean(whus);
    panel.avgSisa = mean(sisas);
    panel.avgPct = pcts.length ? mean(pcts) : null;
    panel.peakPct = pcts.length ? Math.max(...pcts) : null;
    panel.minPct = pcts.length ? Math.min(...pcts) : null;
  }
  const panels = [...panelMap.values()];

  // Data grafik tren utilisasi (%) per gudang
  const chartSeries: WhuSeries[] = panels.map((p) => ({
    code: p.code,
    name: whShort(p.code, p.name),
    color: whColor(p.code),
  }));
  const chartDates = [...new Set(panels.flatMap((p) => p.days.map((d) => d.date)))].sort();
  const dayLbl = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", timeZone: "UTC" });
  const chartPoints: WhuPoint[] = chartDates.map((dt) => {
    const pt: WhuPoint = { label: dayLbl.format(new Date(`${dt}T00:00:00Z`)) };
    for (const p of panels) {
      const d = p.days.find((x) => x.date === dt);
      if (d && d.pct !== null) pt[p.code] = Math.round(d.pct * 1000) / 10;
    }
    return pt;
  });

  const totWhu = perWh.reduce((a, r) => a + n(r.total_whu), 0);
  const totCap = perWh.reduce((a, r) => a + n(r.total_capacity), 0);
  const grandPct = totCap > 0 ? totWhu / totCap : null;

  return (
    <div className="space-y-6">
      {/* Judul */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Warehouse Condition Report — Laporan Kondisi Gudang</h1>
          <p className="text-sm text-slate-500">
            Ringkasan seluruh data gudang · <span className="font-medium text-slate-700">{period.label}</span>
            {snapDate ? ` · snapshot WHU ${fmtDate(snapDate)}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <AutoRefresh />
          <PeriodFilter mode={mode} anchor={anchor} from={period.from} to={period.to} allowYearly />
        </div>
      </header>

      {/* KPI utama */}
      <section className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="card overflow-hidden">
          <div className="bg-gradient-to-br from-blue-600 to-blue-800 px-5 py-4 text-white">
            <div className="text-xs font-semibold text-blue-100">Total WHU (utilisasi lokasi)</div>
            <div className="mt-1 text-3xl font-bold">{fmtInt(totWhu)}</div>
            <div className="text-[11px] text-blue-100">
              dari {totCap > 0 ? fmtInt(totCap) : "—"} kapasitas palet ·{" "}
              <span className={`rounded px-1.5 py-0.5 ${grandPct !== null ? pctClass(grandPct) : "bg-white/10"}`}>
                <AnimatedPct value={grandPct} from={grandPct ?? 0} empty="-" />
              </span>
            </div>
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center text-xs font-semibold text-emerald-600">
            Plan Incoming (barang masuk)
          </div>
          <div className="mt-1 flex items-end gap-2">
            <div className="text-3xl font-bold text-slate-900">{fmtFixed(inTot?.real)}</div>
            <div className="pb-1 text-[11px] text-slate-500">
              palet <Info text="Nilai real: total jumlah palet tanpa pembulatan." />
            </div>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {fmtInt(inTot?.n)} baris · Qty {fmt(inTot?.qty, 0)}
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center text-xs font-semibold text-rose-600">Plan Outgoing (barang keluar)</div>
          <div className="mt-1 flex items-end gap-2">
            <div className="text-3xl font-bold text-slate-900">{fmtFixed(outTot?.real)}</div>
            <div className="pb-1 text-[11px] text-slate-500">
              palet <Info text="Nilai real: total jumlah palet tanpa pembulatan." />
            </div>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {fmtInt(outTot?.n)} baris · Ship Qty {fmt(outTot?.ship, 0)}
          </div>
        </div>
      </section>

      {(Number(inTot?.unreg ?? 0) > 0) && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-800">
          <b>{fmtInt(inTot?.unreg)}</b> item pada periode ini <b>belom terdaftar di database</b> (Qty/Palet = N/A) sehingga paletnya belum dapat dihitung.
        </div>
      )}

      {/* Recap per kategori */}
      {summary.length > 0 && (
        <section className="card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-3">
            <h2 className="text-sm font-bold text-slate-800">
              Recap Kapasitas per Kategori <span className="text-[11px] font-normal text-slate-400">({fmtDate(snapDate)})</span>
            </h2>
          </div>
          <table className="tbl">
            <thead>
              <tr>
                <th>Kategori</th>
                <th className="text-right">Total PP</th>
                <th className="text-right">WHU</th>
                <th className="text-right">
                  Sisa Loc <Info text="Total PP − WHU (lokasi yang masih kosong)." />
                </th>
                <th className="text-right">% Kapasitas</th>
              </tr>
            </thead>
            <tbody>
              {summary.map((r) => {
                const ratio = r.pct === null ? null : Number(r.pct);
                return (
                  <tr key={r.warehouse_code}>
                    <td className="font-semibold text-slate-800">
                      {whShort(r.warehouse_code, r.warehouse_name)}
                    </td>
                    <td className="text-right">{fmtInt(r.total_pp)}</td>
                    <td className="text-right">{fmtInt(r.whu)}</td>
                    <td className="text-right">{fmtInt(r.sisa_loc)}</td>
                    <td className="text-right">
                      <span className={`rounded px-2 py-0.5 ${ratio !== null ? pctClass(ratio) : ""}`}>
                        <AnimatedPct value={ratio} from={ratio ?? 0} empty="-" />
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      {/* WHU harian & rata-rata per gudang (tampilan bulanan) */}
      {panels.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-800">
                WHU Harian &amp; Rata-rata per Gudang{" "}
                <span className="text-[11px] font-normal text-slate-400">{period.label}</span>
              </h2>
              <p className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                <span><b>PP</b> = kapasitas acuan</span>
                <span>·</span>
                <span><b>WHU</b> = palet terpakai</span>
                <span>·</span>
                <span><b>Sisa</b> = PP − WHU</span>
                <span>·</span>
                <span>
                  <b>%</b> = utilisasi
                  <Info text="Rata-rata dihitung dari hari yang memiliki data pada periode ini. Hari Sabtu/Minggu ditandai warna kuning muda." />
                </span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
              <span className="rounded px-2 py-0.5 cell-ok">&lt; 90% aman</span>
              <span className="rounded px-2 py-0.5 cell-warn">90% – 99% waspada</span>
              <span className="rounded px-2 py-0.5 cell-danger">&gt; 99% penuh</span>
            </div>
          </div>

          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800">Tren Utilisasi (%) per Gudang</h3>
              <span className="text-[11px] text-slate-400">satu garis warna per gudang</span>
            </div>
            <MonthlyWhuChart key={`whu-${period.from}-${period.to}`} series={chartSeries} points={chartPoints} />
          </div>

          <MonthlyWhuPanels panels={panels} />
        </section>
      )}
    </div>
  );
}
