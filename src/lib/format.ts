/** Utilitas format angka & tanggal. */

/** Angka aman dari string/number/null. */
export function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * Aturan pembulatan palet: jika ada angka di belakang koma, dihitung 1.
 * Contoh: 0.00001 = 1 ; 6.2 = 7 ; 6 = 6 ; 0 = 0.
 */
export function ceilPallet(v: number | null): number | null {
  if (v === null) return null;
  if (v === 0) return 0;
  return Math.ceil(v);
}

/** Format angka gaya Indonesia (pemisah ribuan titik, desimal koma). */
export function fmt(v: unknown, digits = 2): string {
  const n = num(v);
  if (n === null) return "-";
  return n.toLocaleString("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });
}

/** Format bilangan bulat. */
export function fmtInt(v: unknown): string {
  const n = num(v);
  if (n === null) return "-";
  return Math.round(n).toLocaleString("id-ID");
}

/** Format angka dengan jumlah desimal tetap (default 1), mis. 3577,8 / 1117,0. */
export function fmtFixed(v: unknown, digits = 1): string {
  const n = num(v);
  if (n === null) return "-";
  return n.toLocaleString("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/** Format persentase dari rasio (0.95 -> "95,0%"). */
export function fmtPct(v: number | null, digits = 1): string {
  if (v === null) return "-";
  return `${(v * 100).toLocaleString("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}%`;
}

const TZ = "Asia/Shanghai";

/** Tanggal hari ini (zona Asia/Shanghai) sebagai YYYY-MM-DD. */
export function todayISO(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Format tanggal YYYY-MM-DD -> DD/MM/YYYY. */
export function fmtDate(v: unknown): string {
  if (!v) return "-";
  const s = typeof v === "string" ? v.slice(0, 10) : String(v);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return s;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

/** Tambah n hari pada YYYY-MM-DD. */
export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Awal minggu (Senin) dari tanggal YYYY-MM-DD. */
export function startOfWeek(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7; // Senin = 0
  d.setUTCDate(d.getUTCDate() - day);
  return d.toISOString().slice(0, 10);
}

/** Awal bulan (YYYY-MM-01). */
export function startOfMonth(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

/** Akhir bulan dari tanggal YYYY-MM-DD. */
export function endOfMonth(iso: string): string {
  const d = new Date(`${iso.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1);
  d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}

/** Awal tahun (YYYY-01-01). */
export function startOfYear(iso: string): string {
  return `${iso.slice(0, 4)}-01-01`;
}

/** Akhir tahun (YYYY-12-31). */
export function endOfYear(iso: string): string {
  return `${iso.slice(0, 4)}-12-31`;
}

export type PeriodMode = "daily" | "weekly" | "monthly" | "yearly" | "custom";

export type Period = {
  mode: PeriodMode;
  from: string;
  to: string;
  label: string;
};

/** Hitung rentang tanggal dari mode periode + tanggal acuan. */
export function resolvePeriod(
  mode: PeriodMode,
  anchor: string,
  fromInput?: string,
  toInput?: string,
): Period {
  switch (mode) {
    case "weekly": {
      const from = startOfWeek(anchor);
      return { mode, from, to: addDays(from, 6), label: `Minggu ${fmtDate(from)} - ${fmtDate(addDays(from, 6))}` };
    }
    case "monthly": {
      const from = startOfMonth(anchor);
      const to = endOfMonth(anchor);
      return { mode, from, to, label: `Bulan ${from.slice(0, 7)}` };
    }
    case "yearly": {
      const from = startOfYear(anchor);
      const to = endOfYear(anchor);
      return { mode, from, to, label: `Tahun ${from.slice(0, 4)}` };
    }
    case "custom": {
      const from = fromInput || anchor;
      const to = toInput || from;
      return { mode, from, to, label: `${fmtDate(from)} - ${fmtDate(to)}` };
    }
    default:
      return { mode: "daily", from: anchor, to: anchor, label: fmtDate(anchor) };
  }
}
