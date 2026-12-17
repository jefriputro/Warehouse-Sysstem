import { query } from "@/lib/db";
import { fmt, fmtInt, resolvePeriod, todayISO, type PeriodMode } from "@/lib/format";
import { getFieldHelp } from "@/lib/queries";
import { PeriodFilter } from "@/components/PeriodFilter";
import { OutgoingForm } from "@/components/OutgoingForm";
import { OutgoingUnregistered, type UnregItem } from "@/components/OutgoingUnregistered";
import { Info, Warn } from "@/components/Tooltip";

type SP = Record<string, string | string[] | undefined>;
const s = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const LIMIT = 500;

export default async function OutgoingPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const mode = (s(sp.mode) ?? "daily") as PeriodMode;
  const anchor = s(sp.anchor) ?? todayISO();
  const period = resolvePeriod(mode, anchor, s(sp.from), s(sp.to));
  const help = await getFieldHelp("Outgoing");

  const byUom = await query<{ uom: string | null; o: string | null; sh: string | null; n: string }>(
    `SELECT uom, SUM(order_qty) AS o, SUM(ship_qty) AS sh, COUNT(*) AS n
       FROM outgoing WHERE date BETWEEN $1 AND $2
      GROUP BY uom ORDER BY SUM(ship_qty) DESC NULLS LAST`,
    [period.from, period.to],
  );

  const palet = await query<{ real: string | null; ceil: string | null; unreg: string }>(
    `SELECT SUM(qty_pallet) AS real,
            SUM(CASE WHEN qty_pallet IS NULL THEN 0 ELSE CEIL(qty_pallet) END) AS ceil,
            COUNT(*) FILTER (WHERE qty_per_pallet IS NULL) AS unreg
       FROM outgoing WHERE date BETWEEN $1 AND $2`,
    [period.from, period.to],
  );
  const p = palet[0] ?? { real: null, ceil: null, unreg: "0" };

  const rows = await query<Record<string, string | null>>(
    `SELECT id, order_nbr, to_char(date,'YYYY-MM-DD') AS date, to_char(requested_on,'YYYY-MM-DD') AS requested_on,
            status, warehouse, tipe_storage, inventory_id, description, customer_name,
            order_qty, ship_qty, uom, shipment_nbr, route_nbr, customer, shipping_zone, license_nbr,
            qty_per_pallet, qty_pallet
       FROM outgoing WHERE date BETWEEN $1 AND $2
      ORDER BY date DESC, id DESC LIMIT ${LIMIT}`,
    [period.from, period.to],
  );

  const opts = await query<{ uom: string | null; warehouse: string | null; status: string | null }>(
    `SELECT DISTINCT uom, warehouse, status FROM outgoing`,
  );
  const uomOptions = [...new Set(opts.map((o) => o.uom).filter(Boolean))] as string[];
  const whOptions = [...new Set(opts.map((o) => o.warehouse).filter(Boolean))] as string[];
  const statusOptions = [...new Set(opts.map((o) => o.status).filter(Boolean))] as string[];

  const totO = byUom.reduce((a, r) => a + Number(r.o || 0), 0);
  const totSh = byUom.reduce((a, r) => a + Number(r.sh || 0), 0);

  // Daftar SELURUH item belum terdaftar (Qty/Palet kosong) — tanpa filter tanggal.
  const unregRows = await query<{
    inventory_id: string;
    description: string | null;
    baris: string;
    ship_qty: string | null;
    first_date: string;
    last_date: string;
  }>(
    `SELECT inventory_id,
            MIN(description) AS description,
            COUNT(*) AS baris,
            SUM(ship_qty) AS ship_qty,
            to_char(MIN(date),'YYYY-MM-DD') AS first_date,
            to_char(MAX(date),'YYYY-MM-DD') AS last_date
       FROM outgoing WHERE qty_per_pallet IS NULL
      GROUP BY inventory_id ORDER BY COUNT(*) DESC, inventory_id`,
  );
  const unregItems: UnregItem[] = unregRows.map((u) => ({
    inventory_id: u.inventory_id,
    description: u.description,
    baris: Number(u.baris),
    ship_qty: Number(u.ship_qty ?? 0),
    first_date: u.first_date,
    last_date: u.last_date,
  }));
  const unreg = Number(p.unreg);

  const H = (k: string) => help[k] ?? "";

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Outgoing — Barang Keluar</h1>
          <p className="text-sm text-slate-500">
            Periode <span className="font-medium text-slate-700">{period.label}</span>
          </p>
        </div>
        <PeriodFilter mode={mode} anchor={anchor} from={period.from} to={period.to} />
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="card p-4">
          <div className="text-xs font-semibold text-slate-500">Total Order Qty</div>
          <div className="text-2xl font-bold">{fmt(totO, 0)}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs font-semibold text-slate-500">Total Ship Qty</div>
          <div className="text-2xl font-bold">{fmt(totSh, 0)}</div>
        </div>
        <div className="card p-4">
          <div className="flex items-center text-xs font-semibold text-slate-500">
            Subtotal Palet
            <Info text="Desimal dihitung 1 (mis. 0.00001 = 1); nilai real ditampilkan di bawah." />
          </div>
          <div className="text-2xl font-bold">{fmtInt(p.ceil)}</div>
          <div className="text-[11px] text-slate-500">real: {fmt(p.real, 3)}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs font-semibold text-slate-500">Jumlah Baris</div>
          <div className="text-2xl font-bold">{fmtInt(byUom.reduce((a, r) => a + Number(r.n || 0), 0))}</div>
        </div>
        <div className={`card col-span-2 p-4 lg:col-span-1 ${unregItems.length > 0 ? "ring-1 ring-amber-300" : ""}`}>
          <div className="flex items-center text-xs font-semibold text-slate-500">
            Item Belum Terdaftar
            {unregItems.length > 0 && (
              <Warn text="Ada item yang Qty/Palet-nya N/A (belum ada di database), jadi belum menambah Subtotal Palet. Buka daftarnya untuk mengisi Qty/Palet; perhitungan otomatis ikut berubah." />
            )}
          </div>
          <div className="text-2xl font-bold">{fmtInt(unreg)}</div>
          <div className="text-[11px] text-slate-500">
            {unreg > 0 ? "baris belum terdaftar pada periode ini" : "Semua baris periode ini terdaftar"}
          </div>
          <OutgoingUnregistered items={unregItems} />
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3">
          <h2 className="text-sm font-bold text-slate-800">Total Order Qty &amp; Ship Qty per UOM</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="tbl">
          <thead>
            <tr>
              <th>UOM</th>
              <th className="text-right">Baris</th>
              <th className="text-right">Order Qty</th>
              <th className="text-right">Ship Qty</th>
            </tr>
          </thead>
          <tbody>
            {byUom.map((r) => (
              <tr key={r.uom ?? "-"}>
                <td className="font-semibold">{r.uom ?? "-"}</td>
                <td className="text-right">{fmtInt(r.n)}</td>
                <td className="text-right">{fmt(r.o, 0)}</td>
                <td className="text-right">{fmt(r.sh, 0)}</td>
              </tr>
            ))}
            {!byUom.length && (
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

      <OutgoingForm today={todayISO()} uomOptions={uomOptions} whOptions={whOptions} statusOptions={statusOptions} />

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3">
          <h2 className="text-sm font-bold text-slate-800">
            Detail Barang Keluar{" "}
            {rows.length >= LIMIT && <span className="text-[11px] font-normal text-slate-400">(menampilkan {LIMIT} baris terbaru)</span>}
          </h2>
          <p className="text-[11px] text-slate-500">
            Baris bertanda <span className="font-bold text-amber-600">!</span> = Qty/Palet atau jumlah paletnya N/A (belum ada di
            database), jadi belum ikut dihitung ke total palet.
          </p>
        </div>
        <div className="max-h-[60vh] overflow-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Order Nbr. <Info text={H("Order Nbr.")} /></th>
                <th>Date <Info text={H("Date")} /></th>
                <th>Requested On <Info text={H("Requested On")} /></th>
                <th>Status <Info text={H("Status")} /></th>
                <th>Warehouse <Info text={H("Warehouse")} /></th>
                <th>Type Storage <Info text={H("Type Storage")} /></th>
                <th>Inventory ID <Info text={H("Inventory ID")} /></th>
                <th>Description <Info text={H("Description")} /></th>
                <th>Customer Name <Info text={H("Customer Name")} /></th>
                <th className="text-right">Order Qty <Info text={H("Order Qty")} /></th>
                <th className="text-right">Ship Qty <Info text={H("Ship Qty")} /></th>
                <th>UOM <Info text={H("UOM")} /></th>
                <th>Shipment Nbr. <Info text={H("Shipment Nbr.")} /></th>
                <th>Route Nbr <Info text={H("Route Nbr")} /></th>
                <th>Customor <Info text={H("Customer")} /></th>
                <th>Shipping Zone <Info text={H("Shipping Zone")} /></th>
                <th>License Nbr. <Info text={H("License Nbr.")} /></th>
                <th className="text-right">Qty/Palet <Info text={H("Qty/Palet")} /></th>
                <th className="text-right">Qty Palet <Info text={H("Qty Palet")} /></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const unregistered = r.qty_per_pallet === null;
                return (
                  <tr key={String(r.id)} className={unregistered ? "bg-amber-50" : ""}>
                    <td>{r.order_nbr}</td>
                    <td>
                      {r.date}
                      {unregistered && (
                        <Warn text="Qty/Palet masih N/A (belum ada di database). Baris ini tidak menambah total palet; total otomatis berubah setelah Qty/Palet dilengkapi." />
                      )}
                    </td>
                    <td>{r.requested_on ?? "-"}</td>
                    <td>{r.status}</td>
                    <td>{r.warehouse}</td>
                    <td>{r.tipe_storage}</td>
                    <td className="font-mono text-xs">{r.inventory_id}</td>
                    <td className="max-w-[260px] truncate" title={r.description ?? ""}>{r.description}</td>
                    <td>{r.customer_name}</td>
                    <td className="text-right">{fmt(r.order_qty, 0)}</td>
                    <td className="text-right">{fmt(r.ship_qty, 0)}</td>
                    <td>{r.uom}</td>
                    <td>{r.shipment_nbr}</td>
                    <td>{r.route_nbr}</td>
                    <td>{r.customer}</td>
                    <td>{r.shipping_zone ?? "-"}</td>
                    <td>{r.license_nbr}</td>
                    <td className="text-right">{r.qty_per_pallet === null ? "N/A" : fmt(r.qty_per_pallet, 0)}</td>
                    <td className="text-right">
                      {r.qty_pallet === null ? (
                        <span className="text-amber-600">N/A</span>
                      ) : (
                        <>
                          {fmt(r.qty_pallet, 3)}
                          <span className="ml-1 text-[10px] text-slate-400">({fmtInt(Math.ceil(Number(r.qty_pallet)))})</span>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!rows.length && (
                <tr>
                  <td colSpan={19} className="p-4 text-center text-slate-400">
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
