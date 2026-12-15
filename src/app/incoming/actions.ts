"use server";

import { revalidatePath } from "next/cache";
import { pool } from "@/lib/db";

export type IncomingInput = {
  date: string;
  po: string;
  code: string;
  description: string | null;
  qty: number | null;
  qty_per_pallet: number | null;
  note: string | null;
  wh: string | null;
  d_f: string | null;
};

const COLS = `(date, po, code, description, qty, qty_per_pallet, jumlah_pallet, note, wh, d_f)`;
const VALS = "($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)";

/** jumlah_pallet dihitung otomatis = Qty ÷ Qty per Palet. */
function params(r: IncomingInput) {
  const jumlah =
    r.qty !== null && r.qty_per_pallet ? r.qty / r.qty_per_pallet : null;
  return [
    r.date, r.po, r.code, r.description, r.qty, r.qty_per_pallet, jumlah, r.note, r.wh, r.d_f,
  ];
}

/** Simpan banyak baris sekaligus (tempelan dari Excel). */
export async function addIncomingBulk(rows: IncomingInput[]) {
  if (!rows.length) return;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const r of rows) {
      await client.query(`INSERT INTO incoming ${COLS} VALUES ${VALS}`, params(r));
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
  revalidatePath("/incoming");
}
