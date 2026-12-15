import ExcelJS from "exceljs";
import { query, queryOne } from "./db";
import { todayISO } from "./format";

/**
 * Export workbook meniru struktur file acuan "WHU ALL WH 2026.xlsx".
 * Urutan & nama sheet: Recap, Inc, LP, Luar Pulau, Summary, Incoming,
 * Outgoing, DB, PP, Item Summary, Whu.
 */

/** Angka aman (default 0). */
const N = (v: unknown): number => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};

/** Tanggal dari string ISO (YYYY-MM-DD) menjadi Date lokal. */
const DT = (s: string | null | undefined): Date | null =>
  s ? new Date(s.length === 10 ? `${s}T00:00:00` : s) : null;

type Cell = ExcelJS.CellValue;

/** Sel berisi rumus Excel beserta nilai cached-nya. */
function F(formula: string, result?: number | string | null): ExcelJS.CellFormulaValue {
  if (result === undefined || result === null) return { formula };
  return { formula, result };
}

/** Nama kolom Excel (1 -> A, 27 -> AA). */
function colName(n: number): string {
  let s = "";
  let x = n;
  while (x > 0) {
    const m = (x - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    x = Math.floor((x - 1) / 26);
  }
  return s;
}

const HEAD_FILL = "FF1F3864";
const SUB_FILL = "FFD9E1F2";
const TOTAL_FILL = "FFFFF2CC";

function headCell(cell: ExcelJS.Cell, text: string, dark = true) {
  cell.value = text;
  cell.font = { bold: true, color: { argb: dark ? "FFFFFFFF" : "FF1F2937" } };
  cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: dark ? HEAD_FILL : SUB_FILL } };
  cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
}

function put(ws: ExcelJS.Worksheet, row: number, col: number, value: Cell, fmt?: string) {
  const cell = ws.getCell(row, col);
  cell.value = value as ExcelJS.CellValue;
  if (fmt) cell.numFmt = fmt;
  else if (typeof value === "number") cell.numFmt = Number.isInteger(value) ? "#,##0" : "#,##0.###";
  return cell;
}

const PALLET_FMT = "#,##0.###";
const MONEY = "#,##0";
const PCT = "0.0%";

/* --------------------------- Pengumpulan data --------------------------- */

function collect() {
  return Promise.all([
    queryOne<{ min: string | null; max: string | null }>(
      `SELECT to_char(MIN(date),'YYYY-MM-DD') AS min, to_char(MAX(date),'YYYY-MM-DD') AS max FROM whu_daily`,
    ),
    query<{
      date: string;
      warehouse_id: number;
      warehouse_code: string;
      warehouse_name: string;
      grp: string | null;
      sort_order: number | null;
      total_in_loc: string;
      total_floor: string;
      total_empty: string;
      total_whu: string;
      total_capacity: string | null;
      pallet_kosong: string | null;
      pallet_rusak: string | null;
    }>(`SELECT date::text AS date, warehouse_id, warehouse_code, warehouse_name, grp, sort_order,
               total_in_loc, total_floor, total_empty, total_whu, total_capacity, pallet_kosong, pallet_rusak
          FROM v_warehouse_capacity ORDER BY date, sort_order NULLS LAST`),
    query<{
      date: string;
      warehouse_id: number;
      skl: string | null;
      lokal: string | null;
      imp: string | null;
      lansir: string | null;
      ib: string | null;
      lp: string | null;
    }>(`SELECT date::text AS date, warehouse_id,
               SUM(plan_in_skl) AS skl, SUM(plan_in_lokal) AS lokal,
               SUM(plan_in_import) AS imp, SUM(plan_in_lansir) AS lansir,
               SUM(plan_out_interbranch) AS ib, SUM(plan_out_lp) AS lp
          FROM whu_daily GROUP BY date, warehouse_id`),
    query<{ location_code: string; warehouse_code: string; warehouse_name: string; capacity_value: string | null; in_loc: string | null; floor: string | null; empty_loc: string | null; total: string; pct: string | null }>(
      `SELECT location_code, warehouse_code, warehouse_name, capacity_value, in_loc, floor, empty_loc, total, pct
         FROM v_whu_location WHERE date = (SELECT MAX(date) FROM v_whu_location)`,
    ),
    query<{ ym: string; date: string; category: string; total_pp: string | null; whu: string | null; sisa_loc: string | null; seq: number | null }>(
      `SELECT to_char(date,'YYYY-MM') AS ym, to_char(date,'YYYY-MM-DD') AS date, category, total_pp, whu, sisa_loc, seq
         FROM summary_daily ORDER BY date, seq NULLS LAST, category`,
    ),
    query<{ row_idx: number; col_letter: string; value_text: string | null; value_num: string | null }>(
      `SELECT row_idx, col_letter, value_text, value_num FROM pp_layout ORDER BY row_idx, col_letter`,
    ),
    query<{ date: string; section: string; direction: string; category: string; seq: number | null; ref_no: string | null; code: string | null; description: string | null; qty: string | null; qty_per_pallet: string | null; jumlah_pallet: string | null; customer: string | null }>(
      `SELECT date::text AS date, section, direction, category, seq, ref_no, code, description, qty, qty_per_pallet, jumlah_pallet, customer
         FROM plan_in_out ORDER BY date, seq NULLS LAST, id`,
    ),
    query<{ date: string; storage_type: string; customer: string; seq: number | null }>(
      `SELECT date::text AS date, storage_type, customer, seq FROM lp_tracking ORDER BY date, seq NULLS LAST, id`,
    ),
    query<Record<string, string | null>>(
      `SELECT to_char(shipment_date,'YYYY-MM-DD') AS shipment_date, order_type, order_nbr, inventory_id, free_item,
              shipped_qty, location, uom, ordered_qty, expiration_date, packed_qty, lot_serial, reason_code,
              open_order_qty, description, correct_shipment, picked_qty, qty_per_pallet, qty_pallet
         FROM outgoing_luar_pulau ORDER BY shipment_date, id`,
    ),
    query<Record<string, string | null>>(
      `SELECT to_char(date,'YYYY-MM-DD') AS date, po, code, description, qty, qty_per_pallet, jumlah_pallet, note, wh, d_f
         FROM incoming ORDER BY date DESC, id DESC`,
    ),
    query<Record<string, string | null>>(
      `SELECT to_char(date,'YYYY-MM-DD') AS date, order_nbr, to_char(requested_on,'YYYY-MM-DD') AS requested_on,
              status, warehouse, tipe_storage, inventory_id, description, customer_name, order_qty, ship_qty, uom,
              shipment_nbr, route_nbr, customer, shipping_zone, license_nbr, qty_per_pallet, qty_pallet
         FROM outgoing ORDER BY date DESC, id DESC`,
    ),
    query<{ id: number; group_name: string | null; kelompok_produk: string | null; code: string | null; new_code: string | null; description: string | null; type_product: string | null; storage: string | null }>(
      `SELECT id, group_name, kelompok_produk, code, new_code, description, type_product, storage
         FROM product_master ORDER BY id`,
    ),
    query<{ id: number; code: string; name: string; sort_order: number | null }>(
      `SELECT id, code, name, sort_order FROM pallet_category ORDER BY sort_order NULLS LAST, id`,
    ),
    query<{ product_id: string; pallet_category_id: number; items_per_pallet: string | null }>(
      `SELECT product_id, pallet_category_id, items_per_pallet FROM product_pallet_capacity`,
    ),
    query<{ id: number; warehouse_id: number; rank_no: number; code: string | null; description: string | null; qty: string | null }>(
      `SELECT id, warehouse_id, rank_no, code, description, qty
         FROM item_summary_daily WHERE date = (SELECT MAX(date) FROM item_summary_daily)
        ORDER BY warehouse_id, rank_no`,
    ),
    query<{ id: number; name: string; code: string; sort_order: number | null }>(
      `SELECT id, name, code, sort_order FROM warehouse ORDER BY sort_order NULLS LAST, name`,
    ),
  ]);
}

type Collected = Awaited<ReturnType<typeof collect>>;
type WhCap = Collected[1][number];
type PlanAgg = Collected[2][number];
type LocRow = Collected[3][number];

/* ------------------------------ Sheet: Recap ------------------------------ */

const RECAP_ROWS: [string, string[]][] = [
  ["DRY", ["DRY_AB"]],
  ["FROZEN CS1", ["CS1"]],
  ["FROZEN CS2", ["CS2"]],
  ["FROZEN CS3", ["CS3"]],
  ["AC", ["PREGEL", "COKLAT"]],
  ["PLATINUM", ["F11", "F12", "F15"]],
  ["SB3", ["E42", "E43"]],
];

function buildRecap(wb: ExcelJS.Workbook, d: Collected) {
  const whCap = d[1];
  const locs = d[3];
  const ws = wb.addWorksheet("Recap");

  ws.getColumn(1).width = 4;
  for (let c = 2; c <= 26; c++) ws.getColumn(c).width = 14;

  // Baris 1: header tanggal
  put(ws, 1, 1, "A");
  ws.mergeCells(1, 2, 1, 5);
  headCell(ws.getCell(1, 2), "Date");
  const f1 = ws.getCell(1, 6);
  f1.value = new Date();
  f1.numFmt = "dd/mm/yyyy";
  f1.font = { bold: true };

  // Baris 2: header kolom blok kiri
  const h2: [number, string][] = [
    [2, "TOTAL WHU"], [3, "TOTAL PP"], [4, "WHU"], [5, "SISA LOC"], [6, "%"],
    [8, "RECAP"], [9, "TOTAL IN-OUT WH CT"],
  ];
  for (const [c, t] of h2) headCell(ws.getCell(2, c), t);

  const grpCap = (codes: string[]) => {
    let pp = 0;
    let whu = 0;
    for (const code of codes) {
      const l = locs.find((x: LocRow) => x.location_code === code);
      if (l) {
        pp += N(l.capacity_value);
        whu += N(l.total);
      }
    }
    return { pp, whu };
  };

  for (let i = 0; i < RECAP_ROWS.length; i++) {
    const r = 3 + i;
    const [label, codes] = RECAP_ROWS[i];
    const { pp, whu } = grpCap(codes);
    put(ws, r, 2, label).font = { bold: true };
    put(ws, r, 3, pp, MONEY);
    put(ws, r, 4, whu, MONEY);
    put(ws, r, 5, F(`C${r}-D${r}`, pp - whu), MONEY);
    put(ws, r, 6, F(`IF(C${r}=0,"",D${r}/C${r})`, pp > 0 ? whu / pp : null), PCT);
  }

  // ---- Blok kanan: Plan Incoming / Outgoing per gudang ----
  const headRight: [number, string][] = [
    [11, "PLAN INCOMING DRY"], [12, "TOTAL INCOMING DRY"], [14, "TOTAL OUTGOING DRY"],
    [15, "PLAN INCOMING FRZ"], [16, "TOTAL PP"], [17, "PLAN OUTGOING FRZ"], [18, "TOTAL PP"],
    [19, "PLAN INCOMING PLATINUM"], [20, "TOTAL PP"], [21, "PLAN OUTGOING PLATINUM"], [22, "TOTAL PP"],
    [23, "PLAN INCOMING SB3"], [24, "TOTAL PP"], [25, "PLAN OUTGOING SB3"], [26, "TOTAL PP"],
  ];
  for (const [c, t] of headRight) headCell(ws.getCell(2, c), t);

  const plan = d[2];
  const agg = (wh: number) => plan.find((p: PlanAgg) => p.warehouse_id === wh);
  // Gudang: 1 DRY, 2 FROZEN, 4 PLATINUM, 5 SB3 (diakumulasi semua tanggal)
  const sumFor = (ids: number[]) => {
    const rows = plan.filter((p: PlanAgg) => ids.includes(p.warehouse_id));
    return {
      skl: rows.reduce((a, p) => a + N(p.skl), 0),
      lokal: rows.reduce((a, p) => a + N(p.lokal), 0),
      imp: rows.reduce((a, p) => a + N(p.imp), 0),
      lansir: rows.reduce((a, p) => a + N(p.lansir), 0),
      ib: rows.reduce((a, p) => a + N(p.ib), 0),
      lp: rows.reduce((a, p) => a + N(p.lp), 0),
    };
  };
  const dry = sumFor([1]);
  const frz = sumFor([2]);
  const plt = sumFor([4]);
  const sb3 = sumFor([5]);
  void agg; void whCap;

  // label + nilai kolom K, M, O, Q, S, U, W, Y
  const labels: [number, number, string, number][] = [
    [3, 11, "DRY SKL", dry.skl], [4, 11, "DRY LOKAL", dry.lokal], [5, 11, "DRY IMPOR", dry.imp],
    [3, 13, "DRY INTERBRANCH", dry.ib], [4, 13, "DRY LP", dry.lp],
    [3, 15, "FROZEN LOKAL", frz.lokal], [4, 15, "FROZEN IMPOR", frz.imp], [5, 15, "FROZEN LANSIR", frz.lansir],
    [3, 17, "FROZEN INTERBRANCH", frz.ib], [4, 17, "FROZEN LP", frz.lp], [5, 17, "FROZEN LANSIR", frz.lansir],
    [3, 19, "LOKAL", plt.lokal], [4, 19, "IMPOR", plt.imp],
    [3, 21, "INTERBRANCH", plt.ib], [4, 21, "LP", plt.lp],
    [3, 23, "LOKAL", sb3.lokal], [4, 23, "IMPOR", sb3.imp],
    [3, 25, "INTERBRANCH", sb3.ib], [4, 25, "LP", sb3.lp],
  ];
  for (const [r, lc, text, val] of labels) {
    put(ws, r, lc, text);
    put(ws, r, lc + 1, val, MONEY);
  }
  const totals: [number, string, string, string][] = [
    [11, "TOTAL INCOMING DRY", "L3:L7", "L"], [13, "TOTAL OUTGOING DRY", "N3:N6", "N"],
    [15, "TOTAL INCOMING FROZEN", "P3:P7", "P"], [17, "TOTAL OUTGOING FROZEN", "R3:R6", "R"],
    [19, "TOTAL INCOMING PLATINUM", "T3:T7", "T"], [21, "TOTAL OUTGOING PLATINUM", "V3:V6", "V"],
    [23, "TOTAL INCOMING SB3", "X3:X7", "X"], [25, "TOTAL OUTGOING SB3", "Z3:Z6", "Z"],
  ];
  const numEnd = (ref: string) => Number(ref.split(":")[1].replace(/[A-Z]/g, ""));
  for (const [lc, text, range, col] of totals) {
    put(ws, 8, lc, text).font = { bold: true };
    put(ws, 8, lc + 1, F(`SUM(${range})`, 0), MONEY);
    // cached value
    const c2 = ws.getCell(8, lc + 1);
    const end = numEnd(range);
    let cached = 0;
    for (let rr = 3; rr <= end; rr++) cached += N(ws.getCell(rr, ws.getColumn(lc + 1).number).value as number);
    (c2.value as ExcelJS.CellFormulaValue).result = cached;
    c2.numFmt = MONEY;
    void col;
  }
  // Kolom H (RECAP): rujuk total blok kanan
  const hRefs: [number, string][] = [
    [3, "L8"], [4, "N8"], [5, "P8"], [6, "R8"], [7, "T8"], [8, "V8"], [9, "X8"], [10, "Z8"],
  ];
  for (const [r, ref] of hRefs) put(ws, r, 8, F(ref, null), MONEY);
}

/* ------------------------------- Sheet: Inc ------------------------------- */

const INC_CATS = ["PO SKL", "PO Lokal", "PO Impor"];
const INC_SECTION_W = 26; // Date + 3x6 incoming + 7 outgoing

function buildInc(wb: ExcelJS.Workbook, d: Collected) {
  const rows = d[6];
  const ws = wb.addWorksheet("Inc");
  const sections = ["Dry Jenggolo", "Frozen"];

  for (let c = 1; c <= INC_SECTION_W * sections.length + sections.length; c++) ws.getColumn(c).width = 15;
  ws.getColumn(1).width = 12;

  const subOf = (base: number) => ({
    label: base + 1, code: base + 2, desc: base + 3, qty: base + 4, qpp: base + 5, pallet: base + 6,
  });

  sections.forEach((section, si) => {
    const start = si * (INC_SECTION_W + 1) + 1; // kolom awal (1-based)
    // Baris 1: nama section
    const c1 = ws.getCell(1, start);
    headCell(c1, section);
    ws.mergeCells(1, start, 1, start + INC_SECTION_W - 1);
    // Baris 2: Plan Incoming / Plan Outgoing
    const inc = ws.getCell(2, start + 1);
    headCell(inc, "Plan Incoming", false);
    ws.mergeCells(2, start + 1, 2, start + 18);
    const out = ws.getCell(2, start + 19);
    headCell(out, "Plan Outgoing", false);
    ws.mergeCells(2, start + 19, 2, start + 25);
    // Baris 3: header sub-blok
    const blocks = [
      { base: start, cat: "PO SKL" }, { base: start + 6, cat: "PO Lokal" }, { base: start + 12, cat: "PO Impor" },
      { base: start + 18, cat: "SC Interbranch" },
    ];
    for (const b of blocks) {
      const s = subOf(b.base);
      headCell(ws.getCell(3, s.label), b.cat, false);
      headCell(ws.getCell(3, s.code), "Code", false);
      headCell(ws.getCell(3, s.desc), "Description", false);
      headCell(ws.getCell(3, s.qty), "Qty", false);
      headCell(ws.getCell(3, s.qpp), "Qty/Pallet", false);
      headCell(ws.getCell(3, s.pallet), "Jumlah Pallet", false);
    }
    put(ws, 3, start + 24, "Customer").font = { bold: true };

    // Data: grup per tanggal
    const sRows = rows.filter((r) => r.section === section);
    const dates = [...new Set(sRows.map((r) => r.date))];
    let r = 4;
    for (const date of dates) {
      const day = sRows.filter((x) => x.date === date);
      const byCat = (cat: string) => day.filter((x) => x.category === cat);
      const incoming = INC_CATS.map((c) => byCat(c));
      const outgoing = byCat("SC Interbranch");
      const n = Math.max(1, ...incoming.map((a) => a.length), outgoing.length);
      for (let k = 0; k < n; k++) {
        put(ws, r, start, DT(date), "dd/mm/yyyy");
        incoming.forEach((arr, bi) => {
          const item = arr[k];
          if (!item) return;
          const s = subOf(start + bi * 6);
          put(ws, r, s.label, item.ref_no);
          put(ws, r, s.code, item.code);
          put(ws, r, s.desc, item.description);
          put(ws, r, s.qty, item.qty === null ? null : N(item.qty), MONEY);
          put(ws, r, s.qpp, item.qty_per_pallet === null ? null : N(item.qty_per_pallet), PALLET_FMT);
          put(ws, r, s.pallet, F(`${colName(s.qty)}${r}/${colName(s.qpp)}${r}`, item.jumlah_pallet === null ? null : N(item.jumlah_pallet)), PALLET_FMT);
        });
        const item = outgoing[k];
        if (item) {
          const s = subOf(start + 18);
          put(ws, r, s.label, item.ref_no);
          put(ws, r, s.code, item.code);
          put(ws, r, s.desc, item.description);
          put(ws, r, s.qty, item.qty === null ? null : N(item.qty), MONEY);
          put(ws, r, s.qpp, item.qty_per_pallet === null ? null : N(item.qty_per_pallet), PALLET_FMT);
          put(ws, r, s.pallet, F(`${colName(s.qty)}${r}/${colName(s.qpp)}${r}`, item.jumlah_pallet === null ? null : N(item.jumlah_pallet)), PALLET_FMT);
          put(ws, r, start + 24, item.customer);
        }
        r++;
      }
    }
  });

  ws.views = [{ state: "frozen", xSplit: 1, ySplit: 3 }];
}

/* -------------------------------- Sheet: LP -------------------------------- */

function buildLP(wb: ExcelJS.Workbook, d: Collected) {
  const rows = d[7];
  const ws = wb.addWorksheet("LP");
  for (let c = 1; c <= 13; c++) ws.getColumn(c).width = 30;

  const dates = [...new Set(rows.map((r) => r.date))];
  const types = ["Frz", "Dry", "PL/SC"];
  const perBand = 3;

  let r = 1;
  for (let b = 0; b < dates.length; b += perBand) {
    const band = dates.slice(b, b + perBand);
    // Baris tanggal (merge 3 kolom per blok)
    band.forEach((date, k) => {
      const col = 2 + k * 4;
      const c = ws.getCell(r, col);
      c.value = DT(date);
      c.numFmt = "dd/mm/yyyy";
      c.font = { bold: true };
      c.alignment = { horizontal: "center" };
      ws.mergeCells(r, col, r, col + 2);
      // sub header Frz / Dry / PL/SC
      types.forEach((t, ti) => headCell(ws.getCell(r + 1, col + ti), t, false));
      // isi customer per tipe
      let rr = r + 2;
      const maxRow = Math.max(...types.map((t) => rows.filter((x) => x.date === date && x.storage_type === t).length), 0);
      for (let i = 0; i < maxRow; i++) {
        types.forEach((t, ti) => {
          const list = rows.filter((x) => x.date === date && x.storage_type === t);
          if (list[i]) put(ws, rr + i, col + ti, list[i].customer);
        });
      }
    });
    // hitung tinggi band
    let height = 2;
    band.forEach((date) => {
      const maxRow = Math.max(...types.map((t) => rows.filter((x) => x.date === date && x.storage_type === t).length), 0);
      height = Math.max(height, 2 + maxRow);
    });
    r += height + 1;
  }
}

/* ---------------------------- Sheet: Luar Pulau ---------------------------- */

function buildLuarPulau(wb: ExcelJS.Workbook, d: Collected) {
  const rows = d[8];
  const ws = wb.addWorksheet("Luar Pulau");
  const headers = [
    "Shipment Date", "Order Type", "Order Nbr.", "Inventory ID", "Free Item", "Shipped Qty.", "Location",
    "UOM", "Ordered Qty.", "Expiration Date", "Packed Qty.", "Lot/Serial Nbr.", "Reason Code", "Open Order Qty.",
    "Description", "Correct Shipment", "Picked Qty.", "Qty/Pallet", "Qty Pallet",
  ];
  const widths = [14, 11, 18, 12, 10, 12, 16, 7, 12, 14, 12, 18, 12, 14, 45, 14, 11, 12, 12];
  widths.forEach((w, i) => (ws.getColumn(i + 1).width = w));

  const dataStart = 5;
  // Baris 3: subtotal
  put(ws, 3, 8, "QTY TOTAL").font = { bold: true };
  put(ws, 3, 9, F(`SUBTOTAL(9,I${dataStart}:I${dataStart + rows.length - 1})`, rows.reduce((a, x) => a + N(x.ordered_qty), 0)), MONEY).font = { bold: true };
  put(ws, 3, 10, "CTN").font = { bold: true };
  put(ws, 3, 19, F(`SUBTOTAL(9,S${dataStart}:S${dataStart + rows.length - 1})`, rows.reduce((a, x) => a + N(x.qty_pallet), 0)), PALLET_FMT).font = { bold: true };
  put(ws, 3, 20, "Pallet").font = { bold: true };

  headers.forEach((h, i) => headCell(ws.getCell(4, i + 1), h));

  rows.forEach((x, i) => {
    const r = dataStart + i;
    put(ws, r, 1, DT(x.shipment_date), "dd/mm/yyyy");
    put(ws, r, 2, x.order_type);
    put(ws, r, 3, x.order_nbr);
    put(ws, r, 4, x.inventory_id);
    put(ws, r, 5, x.free_item === "true");
    put(ws, r, 6, x.shipped_qty === null ? null : N(x.shipped_qty), MONEY);
    put(ws, r, 7, x.location);
    put(ws, r, 8, x.uom);
    put(ws, r, 9, x.ordered_qty === null ? null : N(x.ordered_qty), MONEY);
    put(ws, r, 10, x.expiration_date);
    put(ws, r, 11, x.packed_qty === null ? null : N(x.packed_qty), MONEY);
    put(ws, r, 12, x.lot_serial);
    put(ws, r, 13, x.reason_code);
    put(ws, r, 14, x.open_order_qty === null ? null : N(x.open_order_qty), MONEY);
    put(ws, r, 15, x.description);
    put(ws, r, 16, x.correct_shipment === "true");
    put(ws, r, 17, x.picked_qty === null ? null : N(x.picked_qty), MONEY);
    put(ws, r, 18, F(`VLOOKUP(D${r},DB!$D$5:$H$2000,5,0)`, x.qty_per_pallet === null ? null : N(x.qty_per_pallet)), PALLET_FMT);
    put(ws, r, 19, F(`IFERROR(I${r}/R${r},0)`, x.qty_pallet === null ? null : N(x.qty_pallet)), PALLET_FMT);
  });

  ws.views = [{ state: "frozen", ySplit: 4 }];
}

/* ------------------------------ Sheet: Summary ----------------------------- */

const SUM_CATS: [string, number][] = [
  ["Dry", 2], ["Frozen", 8], ["Ac", 14], ["Platinum", 20], ["Sinar Buduran 3", 26],
];

function buildSummary(wb: ExcelJS.Workbook, d: Collected) {
  const rows = d[4];
  const ws = wb.addWorksheet("Summary");
  for (let c = 1; c <= 30; c++) ws.getColumn(c).width = 14;

  put(ws, 1, 2, "Total WHU Gudang Pangan Lestari Sidoarjo").font = { bold: true, size: 13 };

  const months = [...new Set(rows.map((x) => x.ym))];
  let r = 3;
  for (const ym of months) {
    put(ws, r, 2, ym).font = { bold: true, size: 12 };
    r++;
    for (const [cat, col] of SUM_CATS) {
      const grpCell = ws.getCell(r, col);
      headCell(grpCell, cat, false);
      ws.mergeCells(r, col, r, col + 4);
    }
    r++;
    for (const [, col] of SUM_CATS) {
      ["Date", "Total PP", "Whu", "Sisa Loc", "%"].forEach((h, i) => headCell(ws.getCell(r, col + i), h, false));
    }
    r++;
    const start = r;
    const monthRows = rows.filter((x) => x.ym === ym);
    const dayCount = [...new Set(monthRows.map((x) => x.date))].length;
    for (let i = 0; i < dayCount; i++) {
      for (const [cat, col] of SUM_CATS) {
        const list = monthRows.filter((x) => x.category === cat);
        const item = list[i];
        if (!item) continue;
        put(ws, r, col, DT(item.date), "dd/mm/yyyy");
        put(ws, r, col + 1, item.total_pp === null ? null : N(item.total_pp), MONEY);
        put(ws, r, col + 2, item.whu === null ? null : N(item.whu), MONEY);
        put(ws, r, col + 3, F(`${colName(col + 1)}${r}-${colName(col + 2)}${r}`, item.sisa_loc === null ? null : N(item.sisa_loc)), MONEY);
        put(ws, r, col + 4, F(`IF(${colName(col + 1)}${r}=0,"",${colName(col + 2)}${r}/${colName(col + 1)}${r})`, null), PCT);
      }
      r++;
    }
    const end = r - 1;
    for (const [, col] of SUM_CATS) {
      put(ws, r, col, "Average").font = { bold: true };
      for (let k = 1; k <= 4; k++) {
        const L = colName(col + k);
        put(ws, r, col + k, F(`AVERAGE(${L}${start}:${L}${end})`, null), k === 4 ? PCT : (k === 1 ? MONEY : undefined));
      }
      ws.getCell(r, col).fill = { type: "pattern", pattern: "solid", fgColor: { argb: TOTAL_FILL } };
    }
    r += 2;
  }
}

/* ------------------------------ Sheet: Incoming ----------------------------- */

function buildIncoming(wb: ExcelJS.Workbook, d: Collected) {
  const rows = d[9];
  const ws = wb.addWorksheet("Incoming");
  const headers = ["Date", "PO", "Code", "Description", "Qty", "Qty/Pallet", "Jumlah Pallet", "Note", "WH", "D/F"];
  const widths = [12, 20, 10, 50, 12, 12, 12, 12, 10, 8];
  widths.forEach((w, i) => (ws.getColumn(i + 1).width = w));

  const dataStart = 3;
  put(ws, 1, 4, "Total").font = { bold: true };
  put(ws, 1, 5, F(`SUBTOTAL(9,E${dataStart}:E${dataStart + rows.length - 1})`, rows.reduce((a, x) => a + N(x.qty), 0)), MONEY).font = { bold: true };
  put(ws, 1, 6, "CTN").font = { bold: true };
  put(ws, 1, 7, F(`SUBTOTAL(9,G${dataStart}:G${dataStart + rows.length - 1})`, rows.reduce((a, x) => a + N(x.jumlah_pallet), 0)), PALLET_FMT).font = { bold: true };
  put(ws, 1, 8, "PALLET").font = { bold: true };

  headers.forEach((h, i) => headCell(ws.getCell(2, i + 1), h));

  rows.forEach((x, i) => {
    const r = dataStart + i;
    put(ws, r, 1, DT(x.date), "dd/mm/yyyy");
    put(ws, r, 2, x.po);
    put(ws, r, 3, x.code);
    put(ws, r, 4, x.description);
    put(ws, r, 5, x.qty === null ? null : N(x.qty), MONEY);
    put(ws, r, 6, F(`VLOOKUP(C${r},DB!$D$5:$H$2000,5,0)`, x.qty_per_pallet === null ? null : N(x.qty_per_pallet)), PALLET_FMT);
    put(ws, r, 7, F(`E${r}/F${r}`, x.jumlah_pallet === null ? null : N(x.jumlah_pallet)), PALLET_FMT);
    put(ws, r, 8, x.note);
    put(ws, r, 9, x.wh);
    put(ws, r, 10, x.d_f);
  });

  ws.views = [{ state: "frozen", ySplit: 2 }];
}

/* ------------------------------ Sheet: Outgoing ----------------------------- */

function buildOutgoing(wb: ExcelJS.Workbook, d: Collected) {
  const rows = d[10];
  const ws = wb.addWorksheet("Outgoing");
  const headers = [
    "Order Nbr.", "Date", "Requested On", "Status", "Warehouse", "Tipe Storage", "Inventory ID", "Description",
    "Customer Name", "Order Qty", "Ship Qty", "UOM", "Shipment Nbr.", "Route Nbr", "Customer", "Shipping Zone",
    "License Nbr.", "Qty/Pallet", "Qty Pallet",
  ];
  const widths = [16, 12, 13, 11, 11, 12, 12, 45, 20, 11, 11, 7, 16, 14, 18, 12, 14, 11, 11];
  widths.forEach((w, i) => (ws.getColumn(i + 1).width = w));

  const dataStart = 4;
  put(ws, 2, 9, "QTY TOTAL").font = { bold: true };
  put(ws, 2, 10, F(`SUBTOTAL(9,J${dataStart}:J${dataStart + rows.length - 1})`, rows.reduce((a, x) => a + N(x.order_qty), 0)), MONEY).font = { bold: true };
  put(ws, 2, 11, "CTN").font = { bold: true };
  put(ws, 2, 19, F(`SUBTOTAL(9,S${dataStart}:S${dataStart + rows.length - 1})`, rows.reduce((a, x) => a + N(x.qty_pallet), 0)), PALLET_FMT).font = { bold: true };
  put(ws, 2, 20, "Pallet").font = { bold: true };

  headers.forEach((h, i) => headCell(ws.getCell(3, i + 1), h));

  rows.forEach((x, i) => {
    const r = dataStart + i;
    put(ws, r, 1, x.order_nbr);
    put(ws, r, 2, DT(x.date), "dd/mm/yyyy");
    put(ws, r, 3, DT(x.requested_on), "dd/mm/yyyy");
    put(ws, r, 4, x.status);
    put(ws, r, 5, x.warehouse);
    put(ws, r, 6, x.tipe_storage);
    put(ws, r, 7, x.inventory_id);
    put(ws, r, 8, x.description);
    put(ws, r, 9, x.customer_name);
    put(ws, r, 10, x.order_qty === null ? null : N(x.order_qty), MONEY);
    put(ws, r, 11, x.ship_qty === null ? null : N(x.ship_qty), MONEY);
    put(ws, r, 12, x.uom);
    put(ws, r, 13, x.shipment_nbr);
    put(ws, r, 14, x.route_nbr);
    put(ws, r, 15, x.customer);
    put(ws, r, 16, x.shipping_zone);
    put(ws, r, 17, x.license_nbr);
    put(ws, r, 18, F(`VLOOKUP(G${r},DB!$D$5:$H$2000,5,0)`, x.qty_per_pallet === null ? null : N(x.qty_per_pallet)), PALLET_FMT);
    put(ws, r, 19, F(`IFERROR(J${r}/R${r},0)`, x.qty_pallet === null ? null : N(x.qty_pallet)), PALLET_FMT);
  });

  ws.views = [{ state: "frozen", ySplit: 3 }];
}

/* -------------------------------- Sheet: DB -------------------------------- */

function buildDB(wb: ExcelJS.Workbook, d: Collected) {
  const products = d[11];
  const categories = d[12];
  const caps = d[13];
  const ws = wb.addWorksheet("DB");
  const widths = [12, 16, 16, 12, 50, 12, 10, 11, 11, 14, 8, 14];
  widths.forEach((w, i) => (ws.getColumn(i + 1).width = w));
  ws.getColumn(3).width = 18;

  const capMap = new Map<string, number | null>();
  for (const c of caps) capMap.set(`${c.product_id}:${c.pallet_category_id}`, c.items_per_pallet === null ? null : N(c.items_per_pallet));

  const labelFor = (code: string, name: string) => {
    const m: Record<string, string> = {
      HOLDING: "+ HOLDING", PLATINUM: "PLATINUM", SB3: "SINAR BUDURAN 3", KACS: "KACS", IMANDIRI: "INDONESIA MANDIRI",
    };
    return m[code] ?? name;
  };

  // Baris 2 & 3: header berlapis
  const base = ["Group", "Kelompok Produk", "Code", "New Code", "Desc.", "Type Product", "Storage"];
  base.forEach((h, i) => {
    headCell(ws.getCell(2, i + 1), h);
    headCell(ws.getCell(3, i + 1), h);
    ws.mergeCells(2, i + 1, 3, i + 1);
  });
  categories.forEach((c, i) => {
    const col = 8 + i;
    headCell(ws.getCell(2, col), labelFor(c.code, c.name));
    headCell(ws.getCell(3, col), "In Pallet", false);
  });

  products.forEach((p, i) => {
    const r = 4 + i;
    put(ws, r, 1, p.group_name);
    put(ws, r, 2, p.kelompok_produk);
    put(ws, r, 3, p.code);
    put(ws, r, 4, p.new_code);
    put(ws, r, 5, p.description);
    put(ws, r, 6, p.type_product);
    put(ws, r, 7, p.storage);
    categories.forEach((c, ci) => {
      const v = capMap.get(`${p.id}:${c.id}`);
      put(ws, r, 8 + ci, v === undefined || v === null ? 0 : v, MONEY);
    });
  });

  ws.views = [{ state: "frozen", xSplit: 5, ySplit: 3 }];
}

/* -------------------------------- Sheet: PP -------------------------------- */

function buildPP(wb: ExcelJS.Workbook, d: Collected) {
  const cells = d[5];
  const ws = wb.addWorksheet("PP");
  for (let c = 2; c <= 34; c++) ws.getColumn(c).width = 11;

  for (const c of cells) {
    const cell = ws.getCell(c.row_idx, colIndex(c.col_letter));
    if (c.value_text !== null && c.value_text !== undefined && c.value_text !== "") {
      const t = c.value_text;
      if (/^-?\d+(\.\d+)?$/.test(t) && c.value_num !== null) cell.value = N(c.value_num);
      else cell.value = t;
    } else if (c.value_num !== null && c.value_num !== undefined) {
      cell.value = N(c.value_num);
    }
  }
  // merge acuan
  const merges: [string, string][] = [
    ["B2", "S2"], ["U2", "AB2"], ["AD2", "AH2"], ["B3", "G3"], ["H3", "S3"],
    ["H4", "J4"], ["K4", "M4"], ["N4", "S4"], ["J29", "J31"], ["J37", "J39"], ["U18", "V18"], ["AD6", "AE6"],
  ];
  for (const [a, b] of merges) {
    try { ws.mergeCells(a, b); } catch { /* abaikan merge tak valid */ }
  }
}

/** Ubah "AB" -> 28. */
function colIndex(letter: string): number {
  let n = 0;
  for (const ch of letter) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n;
}

/* --------------------------- Sheet: Item Summary --------------------------- */

const ITEM_PAIRS: [string, string][] = [
  ["DRY", "FROZEN"], ["PLATINUM", "SB3"], ["KACS_KRIAN", "KACS_TAMBAK_SAWAH"],
];

function buildItemSummary(wb: ExcelJS.Workbook, d: Collected) {
  const items = d[14];
  const warehouses = d[15];
  const ws = wb.addWorksheet("Item Summary");
  const widths = [5, 12, 45, 11, 5, 12, 45, 11];
  widths.forEach((w, i) => (ws.getColumn(i + 1).width = w));

  const byWh = new Map<number, typeof items>();
  for (const it of items) {
    const arr = byWh.get(it.warehouse_id) ?? [];
    arr.push(it);
    byWh.set(it.warehouse_id, arr);
  }
  const whId = (code: string) => warehouses.find((w) => w.code === code)?.id;

  put(ws, 1, 1, new Date(), "dd/mm/yyyy").font = { bold: true };
  ws.mergeCells(1, 1, 1, 3);

  const block = (startCol: number, row: number, title: string, whid?: number) => {
    headCell(ws.getCell(row, startCol), "No");
    const nameCell = ws.getCell(row, startCol + 1);
    headCell(nameCell, title);
    ws.mergeCells(row, startCol, row + 1, startCol);
    ws.mergeCells(row, startCol + 1, row, startCol + 3);
    headCell(ws.getCell(row + 1, startCol + 1), "Code", false);
    headCell(ws.getCell(row + 1, startCol + 2), "Desc", false);
    headCell(ws.getCell(row + 1, startCol + 3), "Qty in Crt", false);
    const list = (whid ? byWh.get(whid) ?? [] : []).filter((x) => x.rank_no <= 10).sort((a, b) => a.rank_no - b.rank_no);
    for (let i = 0; i < 10; i++) {
      const rr = row + 2 + i;
      const it = list[i];
      put(ws, rr, startCol, it ? it.rank_no : i + 1);
      put(ws, rr, startCol + 1, it?.code ?? null);
      put(ws, rr, startCol + 2, it?.description ?? null);
      put(ws, rr, startCol + 3, it?.qty === null || it?.qty === undefined ? null : N(it.qty), MONEY);
    }
  };

  let r = 2;
  for (const [left, right] of ITEM_PAIRS) {
    const lw = warehouses.find((w) => w.code === left);
    const rw = warehouses.find((w) => w.code === right);
    block(1, r, lw?.name ?? left, whId(left));
    block(5, r, rw?.name ?? right, whId(right));
    r += 13;
  }
}

/* ------------------------------- Sheet: Whu ------------------------------- */

function buildWhu(wb: ExcelJS.Workbook, d: Collected) {
  const whCap = d[1];
  const planAgg = d[2];
  const ws = wb.addWorksheet("Whu");

  const codes = [...new Set(whCap.map((x) => x.warehouse_id))];
  const info = new Map<number, WhCap>();
  for (const x of whCap) info.set(x.warehouse_id, x);
  const planMap = new Map<string, PlanAgg>();
  for (const p of planAgg) planMap.set(`${p.warehouse_id}|${p.date}`, p);

  const dates = [...new Set(whCap.map((x) => x.date))].sort();
  const stride = 21;
  for (let c = 1; c <= stride * codes.length; c++) ws.getColumn(c).width = c % stride === 1 ? 12 : 12;

  const detail = [
    "Date", "Total PP", "PP C", "In Loc", "In Loc C", "Floor", "Empty Loc", "Total", "%",
    "Skl", "Lokal", "Import", "Total PP In", "Interbranch", "LP", "Total PP Out",
    "Total In-Out", "% Estimasi", "Pallet Kosong", "Pallet Rusak",
  ];
  const groups: [number, number, string][] = [
    [2, 9, ""], [10, 13, "Plan In"], [14, 16, "Plan Out"], [17, 18, "Estimasi WHU"], [19, 20, "Pallet"],
  ];

  codes.forEach((whId, bi) => {
    const start = bi * stride + 1;
    const w = info.get(whId);
    // Baris 2: grup
    headCell(ws.getCell(2, start), "Date");
    ws.mergeCells(2, start, 3, start);
    headCell(ws.getCell(3, start), "Date", false);
    for (const [c0, c1, g] of groups) {
      const cell = ws.getCell(2, start + c0 - 1);
      headCell(cell, g === "" ? `WHU ${(w?.warehouse_name ?? "").replace(/^Gudang\s*/i, "").toUpperCase()}` : g);
      ws.mergeCells(2, start + c0 - 1, 2, start + c1 - 1);
    }
    // Baris 3: detail
    detail.forEach((h, i) => headCell(ws.getCell(3, start + i), h, false));

    // Data per tanggal
    dates.forEach((date, ri) => {
      const r = 4 + ri;
      const row = whCap.find((x) => x.warehouse_id === whId && x.date === date);
      const p = planMap.get(`${whId}|${date}`);
      if (!row && !p) return;
      const b = start;
      const L = (off: number) => colName(b + off);
      put(ws, r, b, DT(date), "dd/mm/yyyy");
      put(ws, r, b + 1, N(row?.total_capacity), MONEY);
      put(ws, r, b + 3, N(row?.total_in_loc), MONEY);
      put(ws, r, b + 5, N(row?.total_floor), MONEY);
      put(ws, r, b + 6, N(row?.total_empty), MONEY);
      put(ws, r, b + 7, F(`${L(3)}${r}+${L(5)}${r}`, N(row?.total_in_loc) + N(row?.total_floor)), MONEY);
      put(ws, r, b + 8, F(`${L(7)}${r}/${L(1)}${r}`, null), PCT);
      put(ws, r, b + 9, N(p?.skl), MONEY);
      put(ws, r, b + 10, N(p?.lokal), MONEY);
      put(ws, r, b + 11, N(p?.imp), MONEY);
      put(ws, r, b + 12, F(`SUM(${L(9)}${r}:${L(11)}${r})`, N(p?.skl) + N(p?.lokal) + N(p?.imp)), MONEY);
      put(ws, r, b + 13, N(p?.ib), MONEY);
      put(ws, r, b + 14, N(p?.lp), MONEY);
      put(ws, r, b + 15, F(`SUM(${L(13)}${r}:${L(14)}${r})`, N(p?.ib) + N(p?.lp)), MONEY);
      put(ws, r, b + 16, F(`${L(12)}${r}-${L(15)}${r}`, null), MONEY);
      put(ws, r, b + 17, F(`(${L(7)}${r}+${L(16)}${r})/${L(1)}${r}`, null), PCT);
      put(ws, r, b + 18, N(row?.pallet_kosong), MONEY);
      put(ws, r, b + 19, N(row?.pallet_rusak), MONEY);
    });
  });

  ws.views = [{ state: "frozen", ySplit: 3, xSplit: 1 }];
}

/* ------------------------------ Workbook ---------------------------------- */

export async function buildExportWorkbook(): Promise<Buffer> {
  const d = await collect();

  const wb = new ExcelJS.Workbook();
  wb.creator = "WHU App";
  wb.created = new Date();

  buildRecap(wb, d);
  buildInc(wb, d);
  buildLP(wb, d);
  buildLuarPulau(wb, d);
  buildSummary(wb, d);
  buildIncoming(wb, d);
  buildOutgoing(wb, d);
  buildDB(wb, d);
  buildPP(wb, d);
  buildItemSummary(wb, d);
  buildWhu(wb, d);

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.isBuffer(buf) ? buf : Buffer.from(buf as ArrayBuffer);
}

/** Nama file unduhan. */
export function exportFilename(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `WHU-Export-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.xlsx`;
}

void todayISO;
