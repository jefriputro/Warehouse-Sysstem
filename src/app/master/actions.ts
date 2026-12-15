"use server";

import { revalidatePath } from "next/cache";
import { pool } from "@/lib/db";

export type ProductInput = {
  group_name: string | null;
  kelompok_produk: string | null;
  code: string;
  new_code: string | null;
  description: string | null;
  type_product: string | null;
  storage: string | null;
};

export async function addProduct(input: ProductInput) {
  if (!input.code) throw new Error("Code wajib diisi");
  await pool.query(
    `INSERT INTO product_master (group_name, kelompok_produk, code, new_code, description, type_product, storage)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [input.group_name, input.kelompok_produk, input.code, input.new_code, input.description, input.type_product, input.storage],
  );
  revalidatePath("/master");
}

export async function updateProduct(id: number, input: ProductInput) {
  await pool.query(
    `UPDATE product_master SET group_name=$2, kelompok_produk=$3, code=$4, new_code=$5,
            description=$6, type_product=$7, storage=$8, updated_at=now()
      WHERE id=$1`,
    [id, input.group_name, input.kelompok_produk, input.code, input.new_code, input.description, input.type_product, input.storage],
  );
  revalidatePath("/master");
}

/** Set / ubah jumlah item per palet untuk kategori tertentu. */
export async function setProductCapacity(product_id: number, pallet_category_id: number, items_per_pallet: number | null) {
  if (items_per_pallet === null) {
    await pool.query(`DELETE FROM product_pallet_capacity WHERE product_id=$1 AND pallet_category_id=$2`, [
      product_id,
      pallet_category_id,
    ]);
  } else {
    await pool.query(
      `INSERT INTO product_pallet_capacity (product_id, pallet_category_id, items_per_pallet, updated_at)
       VALUES ($1,$2,$3, now())
       ON CONFLICT (product_id, pallet_category_id)
       DO UPDATE SET items_per_pallet = EXCLUDED.items_per_pallet, updated_at = now()`,
      [product_id, pallet_category_id, items_per_pallet],
    );
  }
  revalidatePath("/master");
}

export async function addPalletCategory(input: { code: string; name: string; description: string | null }) {
  if (!input.code || !input.name) throw new Error("Kode & nama kategori wajib diisi");
  await pool.query(
    `INSERT INTO pallet_category (code, name, description, sort_order)
     VALUES ($1,$2,$3, COALESCE((SELECT MAX(sort_order)+1 FROM pallet_category), 1))
     ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name, description=EXCLUDED.description`,
    [input.code, input.name, input.description],
  );
  revalidatePath("/master");
  revalidatePath("/settings");
}

export async function setPalletCategoryActive(id: number, active: boolean) {
  await pool.query(`UPDATE pallet_category SET active=$2 WHERE id=$1`, [id, active]);
  revalidatePath("/master");
  revalidatePath("/settings");
}
