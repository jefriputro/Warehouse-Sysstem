"use server";

import { revalidatePath } from "next/cache";
import { pool } from "@/lib/db";

export type OutgoingInput = {
  order_nbr: string;
  date: string;
  requested_on: string | null;
  status: string | null;
  warehouse: string | null;
  tipe_storage: string | null;
  inventory_id: string;
  description: string | null;
  customer_name: string | null;
  order_qty: number | null;
  ship_qty: number | null;
  uom: string | null;
  shipment_nbr: string | null;
  route_nbr: string | null;
  customer: string | null;
  shipping_zone: string | null;
  license_nbr: string | null;
  qty_per_pallet: number | null;
};

const COLS = `(order_nbr, date, requested_on, status, warehouse, tipe_storage, inventory_id, description,
   customer_name, order_qty, ship_qty, uom, shipment_nbr, route_nbr, customer, shipping_zone,
   license_nbr, qty_per_pallet, qty_pallet)`;
const VALS = "($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)";

/** Qty Palet dihitung dari Ship Qty / Qty per Palet. */
function params(r: OutgoingInput) {
  const qtyPallet =
    r.ship_qty !== null && r.qty_per_pallet ? r.ship_qty / r.qty_per_pallet : null;
  return [
    r.order_nbr, r.date, r.requested_on, r.status, r.warehouse, r.tipe_storage, r.inventory_id,
    r.description, r.customer_name, r.order_qty, r.ship_qty, r.uom, r.shipment_nbr, r.route_nbr,
    r.customer, r.shipping_zone, r.license_nbr, r.qty_per_pallet, qtyPallet,
  ];
}

/** Simpan banyak baris sekaligus (tempelan dari Excel). */
export async function addOutgoingBulk(rows: OutgoingInput[]) {
  if (!rows.length) return;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const r of rows) {
      await client.query(`INSERT INTO outgoing ${COLS} VALUES ${VALS}`, params(r));
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
  revalidatePath("/outgoing");
}

/**
 * Isi Qty/Palet untuk SEMUA baris outgoing dengan inventory_id tertentu (item yang
 * belum terdaftar), lalu hitung ulang jumlah palet = Ship Qty ÷ Qty per Palet.
 */
export async function fillOutgoingQtyPerPallet(inventoryId: string, qtyPerPallet: number) {
  if (!Number.isFinite(qtyPerPallet) || qtyPerPallet <= 0) {
    throw new Error("Qty per Palet harus angka lebih dari 0");
  }
  const res = await pool.query(
    `UPDATE outgoing
        SET qty_per_pallet = $2,
            qty_pallet = CASE WHEN ship_qty IS NULL THEN NULL ELSE ship_qty / $2 END
      WHERE inventory_id = $1`,
    [inventoryId, qtyPerPallet],
  );
  revalidatePath("/outgoing");
  revalidatePath("/recap");
  return { count: res.rowCount ?? 0 };
}
