import { query } from "@/lib/db";
import { fmt, fmtInt, resolvePeriod, todayISO, type PeriodMode } from "@/lib/format";
import { getFieldHelp } from "@/lib/queries";
import { PeriodFilter } from "@/components/PeriodFilter";
import { IncomingForm } from "@/components/IncomingForm";
import { Info } from "@/components/Tooltip";

type SP = Record<string, string | string[] | undefined>;
const s = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const LIMIT = 500;

export default async function IncomingPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const mode = (s(sp.mode) ?? "daily") as PeriodMode;
  const anchor = s(sp.anchor) ?? todayISO();
  const period = resolvePeriod(mode, anchor, s(sp.from), s(sp.to));
  const help = await getFieldHelp("Incoming");

  const totalsRows = await query<{
    n: string;
    qty: string | null;
    palet_real: string | null;
    palet_ceil: string | null;
    unreg: string;
  }>(
    `SELECT COUNT(*) AS n,
            SUM(qty) AS qty,
            SUM(jumlah_pallet) AS palet_real,
            SUM(CASE WHEN jumlah_pallet IS NULL THEN 0 ELSE CEIL(jumlah_pallet) END) AS palet_ceil,
            COUNT(*) FILTER (WHERE qty_per_pallet IS NULL) AS unreg
       FROM incoming WHERE date BETWEEN $1 AND $2`,
    [period.from, period.to],
  );
  const t = totalsRows[0] ?? { n: "0", qty: null, palet_real: null, palet_ceil: null, unreg: "0" };

  const perDay = await query<{ date: string; n: string; palet_real: string | null; palet_ceil: string | null }>(
    `SELECT to_char(date,'YYYY-MM-DD') AS date, COUNT(*) AS n,
            SUM(jumlah_pallet) AS palet_real,
            SUM(CASE WHEN jumlah_pallet IS NULL THEN 0 ELSE CEIL(jumlah_pallet) END) AS palet_ceil
       FROM incoming WHERE date BETWEEN $1 AND $2
      GROUP BY date ORDER BY date DESC`,
    [period.from, period.to],
  );

  const rows = await query<{
    id: string;
    date: string;
    po: string;
    code: string;
    description: string | null;
    qty: string | null;
    qty_per_pallet: string | null;
    jumlah_pallet: string | null;
    note: string | null;
    wh: string | null;
    d_f: string | null;
  }>(
    `SELECT id, to_char(date,'YYYY-MM-DD') AS date, po, code, description, qty, qty_per_pallet, jumlah_pallet, note, wh, d_f
       FROM incoming WHERE date BETWEEN $1 AND $2
      ORDER BY date DESC, id DESC LIMIT ${LIMIT}`,
    [period.from, period.to],
  );

  const opts = await query<{ wh: string | null; note: string | null; d_f: string | null }>(
    `SELECT DISTINCT wh, note, d_f FROM incoming`,
  );
  const whOptions = [...new Set(opts.map((o) => o.wh).filter(Boolean))] as string[];
  const noteOptions = [...new Set(opts.map((o) => o.note).filter(Boolean))] as string[];
  const dfOptions = [...new Set(opts.map((o) => o.d_f).filter(Boolean))] as string[];

  const unreg = Number(t.unreg);
  const realSum = Number(t.palet_real ?? 0);
  const ceilSum = Number(t.palet_ceil ?? 0);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Incoming — Barang Masuk</h1>
          <p className="text-sm text-slate-500">
            Periode <span className="font-medium text-slate-700">{period.label}</span>
          </p>
        </div>
        <PeriodFilter mode={mode} anchor={anchor} from={period.from} to={period.to} />
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card p-4">
          <div className="text-xs font-semibold text-slate-500">Jumlah Baris</div>
          <div className="text-2xl font-bold">{fmtInt(t.n)}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs font-semibold text-slate-500">Total Qty</div>
          <div className="text-2xl font-bold">{fmt(t.qty, 0)}</div>
        </div>
        <div className="card p-4">
          <div className="flex items-center text-xs font-semibold text-slate-500">
            Subtotal Palet
            <Info text="Nilai real hasil penjumlahan, dan pembulatan: setiap angka di belakang koma dihitung 1 (mis. 0.00001 = 1)." />
          </div>
          <div className="text-2xl font-bold">{fmtInt(ceilSum)}</div>
          <div className="text-[11px] text-slate-500">real: {fmt(realSum, 3)}</div>
        </div>
        <div className={`card p-4 ${unreg > 0 ? "ring-1 ring-amber-300" : ""}`}>
          <div className="text-xs font-semibold text-slate-500">Item Belum Terdaftar</div>
          <div className="text-2xl font-bold">{fmtInt(unreg)}</div>
          <div className="text-[11px] text-slate-500">
            {unreg > 0 ? "Item belom terdaftar di database" : "Semua item terdaftar"}
          </div>
        </div>
      </section>

      <IncomingForm today={todayISO()} whOptions={whOptions} noteOptions={noteOptions} dfOptions={dfOptions} />

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3">
          <h2 className="text-sm font-bold text-slate-800">Subtotal Harian</h2>
        </div>
        <div className="max-h-64 overflow-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th className="text-right">Baris</th>
                <th className="text-right">Palet (real)</th>
                <th className="text-right">Palet (dibulatkan)</th>
              </tr>
            </thead>
            <tbody>
              {perDay.map((d) => (
                <tr key={d.date}>
                  <td>{d.date}</td>
                  <td className="text-right">{fmtInt(d.n)}</td>
                  <td className="text-right">{fmt(d.palet_real, 3)}</td>
                  <td className="text-right font-semibold">{fmtInt(d.palet_ceil)}</td>
                </tr>
              ))}
              {!perDay.length && (
                <tr>
                  <td colSpan={4} className="p-4 text-center text-slate-400">
                    Tidak ada data pada periode ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3">
          <h2 className="text-sm font-bold text-slate-800">
            Detail Barang Masuk {rows.length >= LIMIT && <span className="text-[11px] font-normal text-slate-400">(menampilkan {LIMIT} baris terbaru)</span>}
          </h2>
        </div>
        <div className="max-h-[60vh] overflow-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>
                  Date <Info text={help["Date"] ?? ""} />
                </th>
                <th>
                  PO <Info text={help["PO"] ?? ""} />
                </th>
                <th>
                  Code <Info text={help["Code"] ?? ""} />
                </th>
                <th>
                  Description <Info text={help["Description"] ?? ""} />
                </th>
                <th className="text-right">
                  Qty <Info text={help["Qty"] ?? ""} />
                </th>
                <th className="text-right">
                  Qty / Palet <Info text={help["Qty / Palet"] ?? ""} />
                </th>
                <th className="text-right">Palet (real)</th>
                <th className="text-right">Palet (bulat)</th>
                <th>
                  Note <Info text={help["Note"] ?? ""} />
                </th>
                <th>
                  Warehouse <Info text={help["Warehouse"] ?? ""} />
                </th>
                <th>
                  D/F <Info text={help["D/F"] ?? ""} />
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const unregistered = r.qty_per_pallet === null && r.jumlah_pallet === null;
                return (
                  <tr key={r.id} className={unregistered ? "bg-amber-50" : ""}>
                    <td>{r.date}</td>
                    <td>{r.po}</td>
                    <td className="font-mono text-xs">{r.code}</td>
                    <td className="max-w-[280px] truncate" title={r.description ?? ""}>
                      {r.description}
                    </td>
                    <td className="text-right">{fmt(r.qty, 0)}</td>
                    <td className="text-right">{r.qty_per_pallet === null ? "N/A" : fmt(r.qty_per_pallet, 2)}</td>
                    <td className="text-right">{r.jumlah_pallet === null ? "N/A" : fmt(r.jumlah_pallet, 3)}</td>
                    <td className="text-right">
                      {r.jumlah_pallet === null ? (
                        <span className="text-amber-600">Item belom terdaftar di database</span>
                      ) : (
                        fmtInt(Math.ceil(Number(r.jumlah_pallet)))
                      )}
                    </td>
                    <td>{r.note}</td>
                    <td>{r.wh}</td>
                    <td>{r.d_f}</td>
                  </tr>
                );
              })}
              {!rows.length && (
                <tr>
                  <td colSpan={11} className="p-4 text-center text-slate-400">
                    Tidak ada data pada periode ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
