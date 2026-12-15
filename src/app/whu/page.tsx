import { query } from "@/lib/db";
import { fmtInt, todayISO } from "@/lib/format";
import { getCapacityConfig } from "@/lib/queries";
import { WhuDailyForm, type WhuFormRow } from "@/components/WhuDailyForm";
import { CapacityEditor } from "@/components/CapacityEditor";
import { pctClass } from "@/components/Stat";
import { AnimatedPct } from "@/components/AnimatedPct";

type SP = Record<string, string | string[] | undefined>;
const s = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function WhuPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const date = s(sp.date) ?? todayISO();

  const [{ date: minDate }, { date: maxDate }] = await Promise.all([
    query<{ date: string }>(`SELECT to_char(MIN(date),'YYYY-MM-DD') AS date FROM whu_daily`),
    query<{ date: string }>(`SELECT to_char(MAX(date),'YYYY-MM-DD') AS date FROM whu_daily`),
  ]).then(([a, b]) => [a[0] ?? { date: date }, b[0] ?? { date: date }]);

  const rows = await query<WhuFormRow>(
    `SELECT c.location_code,
            c.warehouse_id,
            w.name AS warehouse_name,
            c.capacity_value::float8 AS capacity_value,
            cci.capacity_value::float8 AS inloc_acuan,
            wd.in_loc::float8 AS in_loc,
            wd.floor::float8 AS floor,
            wd.empty_loc::float8 AS empty_loc,
            wd.plan_in_skl::float8  AS plan_in_skl,
            wd.plan_in_lokal::float8 AS plan_in_lokal,
            wd.plan_in_import::float8 AS plan_in_import,
            wd.plan_in_lansir::float8 AS plan_in_lansir,
            wd.plan_out_interbranch::float8 AS plan_out_interbranch,
            wd.plan_out_lp::float8 AS plan_out_lp,
            wd.plan_out_lansir::float8 AS plan_out_lansir,
            wd.pallet_kosong::float8 AS pallet_kosong,
            wd.pallet_rusak::float8 AS pallet_rusak,
            wd.note
       FROM capacity_config c
       JOIN warehouse w ON w.id = c.warehouse_id
       LEFT JOIN capacity_config cci
              ON cci.warehouse_id = c.warehouse_id
             AND cci.location_code = c.location_code || '_INLOC'
       LEFT JOIN whu_daily wd
              ON wd.location_code = c.location_code AND wd.date = $1
      WHERE c.unit = 'pallet' AND c.location_code NOT LIKE '%\\_INLOC'
      ORDER BY w.sort_order NULLS LAST, c.sort_order NULLS LAST`,
    [date],
  );

  const summary = await query<{
    warehouse_name: string;
    grp: string | null;
    total_whu: string;
    total_capacity: string | null;
  }>(
    `SELECT warehouse_name, grp, total_whu, total_capacity
       FROM v_warehouse_capacity WHERE date = $1 ORDER BY sort_order NULLS LAST`,
    [date],
  );

  const capacities = await getCapacityConfig();

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">WHU — Warehouse Utilization</h1>
          <p className="text-sm text-slate-500">
            Input harian per lokasi &amp; pengaturan angka acuan kapasitas.
          </p>
        </div>
        <form className="flex flex-wrap items-center gap-2" method="get">
          <input type="date" name="date" defaultValue={date} className="inp py-1.5 w-auto" />
          <button className="btn btn-primary" type="submit">
            Buka Tanggal
          </button>
          <span className="text-[11px] text-slate-400">
            data: {minDate} … {maxDate}
          </span>
        </form>
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {summary.map((r) => {
          const whu = Number(r.total_whu || 0);
          const cap = Number(r.total_capacity || 0);
          const pct = cap > 0 ? whu / cap : null;
          return (
            <div key={r.warehouse_name} className="card p-4">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold text-slate-500">{r.warehouse_name}</div>
                {pct !== null && (
                  <span className={`rounded px-1.5 py-0.5 text-[11px] ${pctClass(pct)}`}>
                    <AnimatedPct value={pct} from={pct ?? 0} />
                  </span>
                )}
              </div>
              <div className="mt-1 text-xl font-bold text-slate-900">{fmtInt(whu)}</div>
              <div className="text-[11px] text-slate-500">dari {cap > 0 ? fmtInt(cap) : "—"} palet</div>
            </div>
          );
        })}
      </section>

      <WhuDailyForm date={date} rows={rows} />

      <CapacityEditor rows={capacities} />
    </div>
  );
}
