"use server";

import { revalidatePath } from "next/cache";
import { pool } from "@/lib/db";

export async function addWarehouse(input: {
  code: string;
  name: string;
  grp: string | null;
  kind: string;
}) {
  if (!input.code || !input.name) throw new Error("Kode & nama gudang wajib diisi");
  await pool.query(
    `INSERT INTO warehouse (code, name, grp, kind, sort_order)
     VALUES ($1,$2,$3,$4, COALESCE((SELECT MAX(sort_order)+1 FROM warehouse), 1))
     ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name, grp=EXCLUDED.grp, kind=EXCLUDED.kind`,
    [input.code.toUpperCase(), input.name, input.grp, input.kind],
  );
  revalidatePath("/settings");
  revalidatePath("/item-summary");
  revalidatePath("/whu");
  revalidatePath("/");
}

export async function setWarehouseActive(id: number, active: boolean) {
  await pool.query(`UPDATE warehouse SET active=$2 WHERE id=$1`, [id, active]);
  revalidatePath("/settings");
  revalidatePath("/");
}
