"use server";

import { revalidatePath } from "next/cache";
import { pool } from "@/lib/db";
import type { SjRow } from "@/lib/sj";

/** Simpan/himpun baris rekap kirim untuk satu tanggal (upsert per order nbr.). */
export async function saveSjRows(tanggal: string, rows: SjRow[]) {
  const valid = rows.filter((r) => r.order_nbr);
  if (!valid.length) return { ok: true, count: 0 };

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const r of valid) {
      await client.query(
        `INSERT INTO sj_progress (tanggal, customer, jenis_kendaraan, order_nbr, source_site, description)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (tanggal, order_nbr) DO UPDATE SET
           customer = COALESCE(EXCLUDED.customer, sj_progress.customer),
           jenis_kendaraan = COALESCE(EXCLUDED.jenis_kendaraan, sj_progress.jenis_kendaraan),
           source_site = COALESCE(EXCLUDED.source_site, sj_progress.source_site),
           description = COALESCE(EXCLUDED.description, sj_progress.description),
           updated_at = now()`,
        [tanggal, r.customer, r.jenis_kendaraan, r.order_nbr, r.source_site, r.description],
      );
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
  revalidatePath("/sj-progress");
  return { ok: true, count: valid.length };
}

/** Ubah status checklist "surat jalan sudah diterbitkan" untuk semua baris satu jenis kendaraan. */
export async function setSjTerbitByKendaraan(tanggal: string, kendaraan: string | null, terbit: boolean) {
  await pool.query(
    `UPDATE sj_progress SET sj_terbit = $3, updated_at = now()
      WHERE tanggal = $1 AND jenis_kendaraan IS NOT DISTINCT FROM $2`,
    [tanggal, kendaraan, terbit],
  );
  revalidatePath("/sj-progress");
}

/** Hapus satu baris rekap beserta seluruh file yang menempel padanya. */
export async function deleteSjRow(id: number) {
  await pool.query(`DELETE FROM sj_files WHERE progress_id = $1`, [id]);
  await pool.query(`DELETE FROM sj_progress WHERE id = $1`, [id]);
  revalidatePath("/sj-progress");
}

/** Hapus satu file dari database. */
export async function deleteSjFile(fileId: number) {
  await pool.query(`DELETE FROM sj_files WHERE id = $1`, [fileId]);
  revalidatePath("/sj-progress");
}
