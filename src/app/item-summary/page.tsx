import { query } from "@/lib/db";
import { fmtDate, todayISO } from "@/lib/format";
import { ItemSummaryPaster } from "@/components/ItemSummaryPaster";
import { ItemSummaryTable } from "@/components/ItemSummaryTable";
import { TopItemsChart } from "@/components/LazyCharts";
import type { TopItemGroup } from "@/components/TopItemsChart";
import { DateJump } from "@/components/DateJump";

type SP = Record<string, string | string[] | undefined>;
const s = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function ItemSummaryPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const date = s(sp.date) ?? (await latestDate());

  const warehouses = await query<{ id: number; name: string; code: string; sort_order: number | null }>(
    `SELECT id, name, code, sort_order FROM warehouse WHERE active ORDER BY sort_order NULLS LAST, name`,
  );

  const items = await query<{
    id: number;
    warehouse_id: number;
    rank_no: number;
    code: string | null;
    description: string | null;
    qty: string | null;
  }>(
    `SELECT id, warehouse_id, rank_no, code, description, qty
       FROM item_summary_daily WHERE date = $1 ORDER BY warehouse_id, rank_no`,
    [date],
  );

  const byWh = new Map<number, typeof items>();
  for (const it of items) {
    const arr = byWh.get(it.warehouse_id) ?? [];
    arr.push(it);
    byWh.set(it.warehouse_id, arr);
  }

  // Data grafik: 10 item teratas tiap gudang
  const chartGroups: TopItemGroup[] = warehouses.map((w) => ({
    id: w.id,
    name: w.name,
    color: headerBg(w.name),
    items: (byWh.get(w.id) ?? [])
      .slice()
      .sort((a, b) => a.rank_no - b.rank_no)
      .filter((r) => r.rank_no <= 10)
      .slice(0, 10)
      .map((r) => ({ code: r.code, description: r.description, qty: Number(r.qty ?? 0) || 0 })),
  }));

  const dates = await query<{ date: string }>(
    `SELECT DISTINCT to_char(date,'YYYY-MM-DD') AS date FROM item_summary_daily ORDER BY date DESC`,
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Item Summary</h1>
          <p className="text-sm text-slate-500">
            Daftar item teratas per gudang · tanggal <span className="font-medium text-slate-700">{fmtDate(date)}</span>
          </p>
        </div>
        <form className="flex flex-wrap items-center gap-2" method="get">
          <input type="date" name="date" defaultValue={date} className="inp py-1.5 w-auto" />
          <button className="btn btn-primary" type="submit">Buka</button>
          <DateJump dates={dates.map((d) => d.date)} basePath="/item-summary" />
        </form>
      </header>

      <ItemSummaryPaster today={todayISO()} warehouses={warehouses} />

      {/* Grafik batang horizontal: 10 item teratas tiap gudang */}
      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-bold text-slate-800">
            Grafik 10 Item Teratas per Gudang{" "}
            <span className="text-[11px] font-normal text-slate-400">{fmtDate(date)}</span>
          </h2>
          <p className="text-[11px] text-slate-500">
            Panjang batang = Qty (skala per gudang). Arahkan kursor untuk melihat Code &amp; Description lengkap.
          </p>
        </div>
        <TopItemsChart key={date} groups={chartGroups} />
      </section>

      {/* Dua tabel berdampingan per baris (mirip susunan Excel); tiap tabel bisa diedit */}
      <section className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {warehouses.map((w) => (
          <ItemSummaryTable
            key={w.id}
            date={date}
            warehouseId={w.id}
            warehouseName={w.name}
            headerColor={headerBg(w.name)}
            rows={byWh.get(w.id) ?? []}
          />
        ))}
      </section>
    </div>
  );
}

async function latestDate(): Promise<string> {
  const rows = await query<{ date: string }>(
    `SELECT COALESCE(to_char(MAX(date),'YYYY-MM-DD'), to_char(now(),'YYYY-MM-DD')) AS date FROM item_summary_daily`,
  );
  return rows[0]?.date ?? todayISO();
}

/** Warna bar judul tiap gudang (meniru warna tabel di Excel). */
function headerBg(name: string): string {
  const n = name.toLowerCase();
  if (/bahan pembantu|plastik/.test(n)) return "#5B9BD5";
  if (/krian|tambak|tmbak/.test(n)) return "#FFC000";
  if (/golden|indotama|gmm/.test(n)) return "#7030A0";
  if (/indonesia mandiri|\bgim\b/.test(n)) return "#C00000";
  if (/coklat|callebaut/.test(n)) return "#8B5E3C";
  if (/frozen/.test(n)) return "#4472C4";
  if (/platinum/.test(n)) return "#70AD47";
  if (/dry/.test(n)) return "#ED7D31";
  if (/sb3|sinar buduran/.test(n)) return "#E53935";
  if (/control room|chill/.test(n)) return "#00B0F0";
  return "#64748B";
}
