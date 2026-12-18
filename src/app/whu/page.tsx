import { query } from "@/lib/db";
import { fmtInt, todayISO } from "@/lib/format";
import { getCapacityConfig, getLastWhuDate } from "@/lib/queries";
import { WhuDailyForm, type WhuFormRow, type PlanInMap, type PlanOutMap } from "@/components/WhuDailyForm";
import { CapacityEditor } from "@/components/CapacityEditor";
import { pctClass } from "@/components/Stat";
import { AnimatedPct } from "@/components/AnimatedPct";

type SP = Record<string, string | string[] | undefined>;
const s = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function WhuPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const date = s(sp.date) ?? (await getLastWhuDate()) ?? todayISO();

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

  // Plan In dihitung otomatis dari tabel incoming untuk tanggal ini, lalu dipetakan
  // ke lokasi WHU. Angka di belakang koma dihitung 1 (CEIL) per tanggal.
  const planInRows = await query<{
    location_code: string;
    skl: string | null;
    lokal: string | null;
    imp: string | null;
    lansir: string | null;
  }>(
    `WITH mapped AS (
       SELECT CASE
                WHEN i.wh = 'SC' THEN 'E42'
                WHEN i.wh = 'PL' THEN 'F11'
                WHEN i.wh = 'CT' AND i.d_f = 'DRY' THEN 'DRY_AB'
                WHEN i.wh = 'CT' AND i.d_f = 'FRZ' THEN 'CS1'
                WHEN i.wh = 'CT' AND i.d_f IN ('CHILL','CHIL','AC') THEN 'COKLAT'
              END AS location_code,
              CASE
                WHEN i.note = 'SKL' THEN 'skl'
                WHEN i.note = 'LOKAL' THEN 'lokal'
                WHEN i.note IN ('IMPORT','IMPOR') THEN 'import'
                WHEN i.note = 'LANSIR' THEN 'lansir'
              END AS cat,
              i.jumlah_pallet
         FROM incoming i
        WHERE i.date = $1
     )
     SELECT location_code,
            CEIL(SUM(jumlah_pallet) FILTER (WHERE cat = 'skl'))::float8    AS skl,
            CEIL(SUM(jumlah_pallet) FILTER (WHERE cat = 'lokal'))::float8  AS lokal,
            CEIL(SUM(jumlah_pallet) FILTER (WHERE cat = 'import'))::float8 AS imp,
            CEIL(SUM(jumlah_pallet) FILTER (WHERE cat = 'lansir'))::float8 AS lansir
       FROM mapped
      WHERE location_code IS NOT NULL AND cat IS NOT NULL
      GROUP BY location_code`,
    [date],
  );
  // Lokasi WHU yang menerima Plan In otomatis (hasil pemetaan incoming di atas).
  const MAPPED_LOCATIONS = ["DRY_AB", "CS1", "COKLAT", "E42", "F11"];
  const planIn: PlanInMap = {};
  for (const loc of MAPPED_LOCATIONS) {
    planIn[loc] = { plan_in_skl: 0, plan_in_lokal: 0, plan_in_import: 0, plan_in_lansir: 0 };
  }
  for (const r of planInRows) {
    planIn[r.location_code] = {
      plan_in_skl: r.skl === null ? 0 : Number(r.skl),
      plan_in_lokal: r.lokal === null ? 0 : Number(r.lokal),
      plan_in_import: r.imp === null ? 0 : Number(r.imp),
      plan_in_lansir: r.lansir === null ? 0 : Number(r.lansir),
    };
  }

  // Plan Out Interbranch dihitung otomatis dari tabel outgoing untuk tanggal ini.
  // Hanya Order Nbr berawalan "SC" yang dihitung ("SO" dikecualikan), lalu
  // dipetakan ke lokasi WHU. Angka di belakang koma dihitung 1 (CEIL) per tanggal.
  const planOutRows = await query<{ location_code: string; interbranch: string | null }>(
    `WITH mapped AS (
       SELECT CASE
                WHEN o.warehouse = 'SDA-CT' AND o.tipe_storage = 'DRY'    THEN 'DRY_AB'
                WHEN o.warehouse = 'SDA-CT' AND o.tipe_storage IN ('CHILL','CHIL') THEN 'COKLAT'
                WHEN o.warehouse = 'SDA-CT' AND o.tipe_storage = 'FROZEN' THEN 'CS1'
                WHEN o.warehouse = 'SDA-PL' AND o.tipe_storage = 'DRY'    THEN 'F11'
                WHEN o.warehouse = 'SDA-SC' AND o.tipe_storage = 'DRY'    THEN 'E42'
              END AS location_code,
              o.qty_pallet
         FROM outgoing o
        WHERE o.date = $1 AND o.order_nbr LIKE 'SC%'
     )
     SELECT location_code, CEIL(SUM(qty_pallet))::float8 AS interbranch
       FROM mapped
      WHERE location_code IS NOT NULL
      GROUP BY location_code`,
    [date],
  );
  // Lokasi WHU yang menerima Plan Out Interbranch otomatis (hasil pemetaan outgoing).
  const planOut: PlanOutMap = {};
  for (const loc of MAPPED_LOCATIONS) planOut[loc] = 0;
  for (const r of planOutRows) {
    planOut[r.location_code] = r.interbranch === null ? 0 : Number(r.interbranch);
  }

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

      <WhuDailyForm date={date} rows={rows} planIn={planIn} planOut={planOut} />

      <CapacityEditor rows={capacities} />
    </div>
  );
}
