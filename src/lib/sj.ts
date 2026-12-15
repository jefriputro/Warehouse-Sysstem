/**
 * Tipe & parser untuk rekap kirim harian (SJ Progress).
 *
 * Parser menerima hasil OCR dari screenshot rekap kirim, lalu mengubahnya
 * menjadi baris terstruktur: customer, jenis kendaraan, order nbr., source site,
 * dan description. Deteksi kolom memakai koordinat (bbox) kata dari OCR,
 * dengan cadangan (fallback) berbasis pola teks bila kolom tidak terdeteksi.
 */

export type SjRow = {
  customer: string | null;
  jenis_kendaraan: string | null;
  order_nbr: string;
  source_site: string | null;
  description: string | null;
};

export type OcrWord = { text: string; x0: number; y0: number; x1: number; y1: number };

/** Pola nomor surat jalan, mis. SC0126-012737. */
const ORDER_RE = /[A-Z]{1,4}\s?\d{3,4}\s*-\s*\d{4,8}/;

export const CUSTOMERS = [
  "DENPASAR",
  "JAKARTA",
  "JEMBER",
  "MAKASSAR",
  "MALANG",
  "SEMARANG",
  "SOLO",
  "YOGYAKARTA",
];

export const SOURCE_SITES = [
  "SKL",
  "JENGGOLO",
  "SINAR BUDURAN 3",
  "KACS TAMBAK SAWAH",
  "PLATINUM",
  "GOLDEN",
];

const up = (s: string) => s.toUpperCase().replace(/\s+/g, " ").trim();
const normOrder = (raw: string) => raw.toUpperCase().replace(/\s+/g, "");

type Row = { y0: number; y1: number; words: OcrWord[] };
type Cell = { y: number; text: string };

function median(nums: number[]): number {
  if (!nums.length) return 0;
  const a = [...nums].sort((x, y) => x - y);
  return a[Math.floor(a.length / 2)];
}

/** Kelompokkan kata menjadi baris berdasarkan tumpang-tindih vertikal. */
function groupRows(words: OcrWord[]): Row[] {
  if (!words.length) return [];
  const h = median(words.map((w) => w.y1 - w.y0)) || 10;
  const tol = h * 0.6;
  const rows: Row[] = [];
  for (const w of [...words].sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0)) {
    const cy = (w.y0 + w.y1) / 2;
    let best: Row | null = null;
    let bestD = Infinity;
    for (const r of rows) {
      const d = Math.abs(cy - (r.y0 + r.y1) / 2);
      if (d <= tol && d < bestD) {
        best = r;
        bestD = d;
      }
    }
    if (best) {
      best.words.push(w);
      best.y0 = Math.min(best.y0, w.y0);
      best.y1 = Math.max(best.y1, w.y1);
    } else {
      rows.push({ y0: w.y0, y1: w.y1, words: [w] });
    }
  }
  rows.sort((a, b) => a.y0 - b.y0);
  for (const r of rows) r.words.sort((a, b) => a.x0 - b.x0);
  return rows;
}

function nearest(cells: Cell[], y: number): string | null {
  let best: Cell | null = null;
  let bd = Infinity;
  for (const c of cells) {
    const d = Math.abs(c.y - y);
    if (d < bd) {
      bd = d;
      best = c;
    }
  }
  return best ? best.text : null;
}

/** Ubah hasil OCR (kata + bbox) menjadi baris rekap kirim. */
export function parseRekap(words: OcrWord[], text?: string): SjRow[] {
  const clean = words.filter((w) => w.text.trim());
  if (!clean.length) return parseRekapText(text ?? "");

  const rows = groupRows(clean);
  const headerIdx = rows.findIndex((r) => {
    const t = up(r.words.map((w) => w.text).join(" "));
    return t.includes("CUSTOMER") && t.includes("ORDER");
  });
  if (headerIdx < 0) {
    return parseRekapText(rows.map((r) => r.words.map((w) => w.text).join(" ")).join("\n"));
  }

  const hw = rows[headerIdx].words;
  const findX = (label: string) => hw.find((w) => up(w.text).startsWith(label))?.x0 ?? null;
  const b = [findX("CUSTOMER"), findX("JENIS"), findX("ORDER"), findX("SOURCE"), findX("DESCRIPTION")];
  const asc =
    b.every((x) => x !== null) &&
    b[0]! < b[1]! &&
    b[1]! < b[2]! &&
    b[2]! < b[3]! &&
    b[3]! < b[4]!;
  if (!asc) {
    return parseRekapText(rows.map((r) => r.words.map((w) => w.text).join(" ")).join("\n"));
  }
  const B = b as number[];

  const colOf = (w: OcrWord) => {
    const cx = (w.x0 + w.x1) / 2;
    for (let i = B.length - 1; i >= 0; i--) if (cx >= B[i]) return i;
    return 0;
  };

  const cols: Cell[][] = [[], [], [], [], []];
  for (const r of rows.slice(headerIdx + 1)) {
    const cy = (r.y0 + r.y1) / 2;
    const bucket: string[][] = [[], [], [], [], []];
    for (const w of r.words) bucket[colOf(w)].push(w.text);
    for (let i = 0; i < 5; i++) {
      const t = bucket[i].join(" ").trim();
      if (t) cols[i].push({ y: cy, text: t });
    }
  }

  const orders: { y: number; order: string }[] = [];
  for (const c of cols[2]) {
    const m = up(c.text).match(ORDER_RE);
    if (m) orders.push({ y: c.y, order: normOrder(m[0]) });
  }
  if (!orders.length) {
    return parseRekapText(rows.map((r) => r.words.map((w) => w.text).join(" ")).join("\n"));
  }

  const seen = new Set<string>();
  const out: SjRow[] = [];
  for (const o of orders) {
    if (seen.has(o.order)) continue;
    seen.add(o.order);
    out.push({
      customer: nearest(cols[0], o.y),
      jenis_kendaraan: nearest(cols[1], o.y),
      order_nbr: o.order,
      source_site: nearest(cols[3], o.y),
      description: nearest(cols[4], o.y),
    });
  }
  return out;
}

/** Cadangan: parsing berbasis pola teks (tanpa koordinat). */
export function parseRekapText(text: string): SjRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const out: SjRow[] = [];
  let curCustomer: string | null = null;
  let curJenis: string | null = null;

  for (const line of lines) {
    const U = up(line);
    if (CUSTOMERS.some((c) => U === c)) {
      curCustomer = U;
      continue;
    }
    const om = U.match(ORDER_RE);
    if (om) {
      const site = SOURCE_SITES.find((s) => U.includes(s)) ?? null;
      out.push({
        customer: curCustomer,
        jenis_kendaraan: curJenis,
        order_nbr: normOrder(om[0]),
        source_site: site,
        description: null,
      });
      continue;
    }
    if (SOURCE_SITES.some((s) => U === s)) continue; // baris site tanpa order
    if (line === U && /[A-Z]/.test(U)) {
      curJenis = U; // kandidat jenis kendaraan (umumnya huruf kapital)
    } else {
      // kalimat deskripsi → tempelkan ke baris terakhir pada jenis yang sama
      for (let i = out.length - 1; i >= 0; i--) {
        if (out[i].jenis_kendaraan === curJenis) out[i].description = line;
        else break;
      }
    }
  }
  return out;
}
