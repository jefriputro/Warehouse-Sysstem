import { query, queryOne } from "./db";

export type Warehouse = {
  id: number;
  code: string;
  name: string;
  grp: string | null;
  kind: string | null;
  sort_order: number | null;
  active: boolean;
};

export type PalletCategory = {
  id: number;
  code: string;
  name: string;
  description: string | null;
  sort_order: number | null;
  active: boolean;
};

export type CapacityConfig = {
  id: number;
  warehouse_id: number;
  warehouse_code: string;
  warehouse_name: string;
  location_code: string;
  label: string;
  capacity_value: number | null;
  unit: string;
  counts_in_total: boolean;
  help_text: string | null;
  sort_order: number | null;
};

export function getWarehouses() {
  return query<Warehouse>(
    `SELECT id, code, name, grp, kind, sort_order, active
       FROM warehouse WHERE active ORDER BY sort_order NULLS LAST, name`,
  );
}

export function getPalletCategories() {
  return query<PalletCategory>(
    `SELECT id, code, name, description, sort_order, active
       FROM pallet_category WHERE active ORDER BY sort_order NULLS LAST, name`,
  );
}

export function getCapacityConfig() {
  return query<CapacityConfig>(
    `SELECT c.id, c.warehouse_id, w.code AS warehouse_code, w.name AS warehouse_name,
            c.location_code, c.label, c.capacity_value, c.unit, c.counts_in_total, c.help_text, c.sort_order
       FROM capacity_config c
       JOIN warehouse w ON w.id = c.warehouse_id
      ORDER BY w.sort_order NULLS LAST, c.sort_order NULLS LAST, c.location_code`,
  );
}

export async function getFieldHelp(sheet: string) {
  const rows = await query<{ field: string; help_text: string }>(
    `SELECT field, help_text FROM field_help WHERE sheet = $1`,
    [sheet],
  );
  const map: Record<string, string> = {};
  for (const r of rows) map[r.field] = r.help_text;
  return map;
}

/**
 * Tanggal data terakhir yang benar-benar berisi input — dipakai sebagai
 * nilai default filter tanggal/snapshot, menggantikan "hari ini".
 * Baris template kosong (floor & empty_loc masih NULL) tidak dihitung.
 */
export async function getLastWhuDate(): Promise<string | null> {
  const r = await queryOne<{ date: string | null }>(
    `SELECT to_char(MAX(date),'YYYY-MM-DD') AS date
       FROM whu_daily
      WHERE floor IS NOT NULL OR empty_loc IS NOT NULL`,
  );
  return r?.date ?? null;
}

/** Tanggal data incoming terakhir. */
export async function getLastIncomingDate(): Promise<string | null> {
  const r = await queryOne<{ date: string | null }>(
    `SELECT to_char(MAX(date),'YYYY-MM-DD') AS date FROM incoming`,
  );
  return r?.date ?? null;
}

/** Tanggal data outgoing terakhir. */
export async function getLastOutgoingDate(): Promise<string | null> {
  const r = await queryOne<{ date: string | null }>(
    `SELECT to_char(MAX(date),'YYYY-MM-DD') AS date FROM outgoing`,
  );
  return r?.date ?? null;
}

/** Tanggal terakhir pada progres pengiriman SJ. */
export async function getLastSjDate(): Promise<string | null> {
  const r = await queryOne<{ date: string | null }>(
    `SELECT to_char(MAX(tanggal),'YYYY-MM-DD') AS date FROM sj_progress`,
  );
  return r?.date ?? null;
}
