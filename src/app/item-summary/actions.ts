"use server";

import { revalidatePath } from "next/cache";
import { pool } from "@/lib/db";

export type ItemRow = { code: string; description: string | null; qty: number | null };

/**
 * Simpan daftar item teratas untuk satu gudang pada satu tanggal.
 * Baris lama untuk tanggal+gudang tersebut diganti dengan yang baru (rank berurutan).
 */
export async function saveItemSummary(date: string, warehouse_id: number, rows: ItemRow[]) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(`DELETE FROM item_summary_daily WHERE date = $1 AND warehouse_id = $2`, [date, warehouse_id]);
    let rank = 1;
    for (const r of rows) {
      if (!r.code && !r.description) continue;
      await client.query(
        `INSERT INTO item_summary_daily (date, warehouse_id, rank_no, code, description, qty)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [date, warehouse_id, rank, r.code || null, r.description || null, r.qty],
      );
      rank += 1;
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
  revalidatePath("/item-summary");
  revalidatePath("/recap");
  return { ok: true };
}

export async function deleteItemSummaryRow(id: number) {
  await pool.query(`DELETE FROM item_summary_daily WHERE id = $1`, [id]);
  revalidatePath("/item-summary");
}
