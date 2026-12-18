"use server";

import { revalidatePath } from "next/cache";
import { pool } from "@/lib/db";

export type WhuRowInput = {
  location_code: string;
  warehouse_id: number;
  in_loc: number | null;
  floor: number | null;
  empty_loc: number | null;
  plan_in_skl: number | null;
  plan_in_lokal: number | null;
  plan_in_import: number | null;
  plan_in_lansir: number | null;
  plan_out_interbranch: number | null;
  plan_out_lp: number | null;
  plan_out_lansir: number | null;
  pallet_kosong: number | null;
  pallet_rusak: number | null;
  note: string | null;
};

const COLS = [
  "date", "location_code", "warehouse_id", "in_loc", "floor", "empty_loc",
  "plan_in_skl", "plan_in_lokal", "plan_in_import", "plan_in_lansir",
  "plan_out_interbranch", "plan_out_lp", "plan_out_lansir",
  "pallet_kosong", "pallet_rusak", "note",
] as const;

/** Simpan / perbarui input WHU harian untuk satu tanggal. */
export async function saveWhuDaily(date: string, rows: WhuRowInput[]) {
  if (!rows.length) return { ok: true, count: 0 };
  const values: unknown[] = [];
  const tuples = rows.map((r, i) => {
    const base = i * COLS.length;
    values.push(
      date, r.location_code, r.warehouse_id, r.in_loc, r.floor, r.empty_loc,
      r.plan_in_skl, r.plan_in_lokal, r.plan_in_import, r.plan_in_lansir,
      r.plan_out_interbranch, r.plan_out_lp, r.plan_out_lansir,
      r.pallet_kosong, r.pallet_rusak, r.note,
    );
    return `(${COLS.map((_, j) => `$${base + j + 1}`).join(",")})`;
  });

  const sql = `
    INSERT INTO whu_daily (${COLS.join(",")})
    VALUES ${tuples.join(",")}
    ON CONFLICT (date, location_code) DO UPDATE SET
      warehouse_id = EXCLUDED.warehouse_id,
      in_loc = EXCLUDED.in_loc,
      floor = EXCLUDED.floor,
      empty_loc = EXCLUDED.empty_loc,
      plan_in_skl = EXCLUDED.plan_in_skl,
      plan_in_lokal = EXCLUDED.plan_in_lokal,
      plan_in_import = EXCLUDED.plan_in_import,
      plan_in_lansir = EXCLUDED.plan_in_lansir,
      plan_out_interbranch = EXCLUDED.plan_out_interbranch,
      plan_out_lp = EXCLUDED.plan_out_lp,
      plan_out_lansir = EXCLUDED.plan_out_lansir,
      pallet_kosong = EXCLUDED.pallet_kosong,
      pallet_rusak = EXCLUDED.pallet_rusak,
      note = EXCLUDED.note,
      updated_at = now()`;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(sql, values as never[]);
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
  revalidatePath("/whu");
  revalidatePath("/");
  revalidatePath("/recap");
  return { ok: true, count: rows.length };
}

/** Ubah angka acuan kapasitas (dengan peringatan di UI). */
export async function updateCapacity(id: number, capacity_value: number) {
  const client = await pool.connect();
  try {
    await client.query(
      `UPDATE capacity_config SET capacity_value = $1, updated_at = now() WHERE id = $2`,
      [capacity_value, id],
    );
  } finally {
    client.release();
  }
  revalidatePath("/whu");
  revalidatePath("/");
  revalidatePath("/settings");
  return { ok: true };
}

/**
 * Tandai apakah suatu lokasi ikut dihitung ke total gudang (PP & WHU).
 * Lokasi yang tidak ikut (mis. Dry C) tetap tersimpan di input harian namun
 * tidak menambah angka acuan maupun WHU gudangnya — sesuai susunan Excel.
 */
export async function updateCapacityCounts(id: number, counts_in_total: boolean) {
  const client = await pool.connect();
  try {
    await client.query(
      `UPDATE capacity_config SET counts_in_total = $1, updated_at = now() WHERE id = $2`,
      [counts_in_total, id],
    );
  } finally {
    client.release();
  }
  revalidatePath("/whu");
  revalidatePath("/");
  revalidatePath("/settings");
  return { ok: true };
}
