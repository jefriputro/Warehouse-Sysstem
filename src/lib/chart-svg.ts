/**
 * Pembuat grafik SVG sederhana (tanpa DOM) yang dirender menjadi gambar PNG
 * oleh `sharp` saat proses export Excel di sisi server.
 */

export type ChartSeries = { label: string; color: string };

const FONT = "Segoe UI, Arial, Helvetica, sans-serif";

function esc(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Format angka gaya Indonesia tanpa desimal. */
function nf(v: number): string {
  return v.toLocaleString("id-ID", { maximumFractionDigits: 0 });
}

/** Bulatkan ke atas ke angka "cantik" untuk batas sumbu Y. */
function niceCeil(v: number): number {
  if (!Number.isFinite(v) || v <= 0) return 1;
  const exp = Math.floor(Math.log10(v));
  const base = Math.pow(10, exp);
  const n = v / base;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * base;
}

/** Perpendek label sumbu agar tidak terlalu panjang. */
function shorten(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

type BarOpts = {
  width: number;
  height: number;
  categories: { label: string; values: number[] }[];
  series: ChartSeries[];
  title?: string;
  percent?: boolean;
  valueLabels?: boolean;
  rotate?: boolean;
};

/** Grafik batang (1 atau beberapa seri berdampingan). */
export function barChartSvg(o: BarOpts): string {
  const { width, height, categories, series } = o;
  const padT = o.title ? 48 : 20;
  const padB = o.rotate === false ? 44 : 66;
  const padL = 60;
  const padR = 18;
  const plotW = Math.max(1, width - padL - padR);
  const plotH = Math.max(1, height - padT - padB);

  const maxRaw = Math.max(0, ...categories.flatMap((c) => c.values));
  const max = o.percent ? 100 : niceCeil(maxRaw);
  const ticks = 5;
  const yOf = (v: number) => padT + plotH - (v / max) * plotH;

  const band = plotW / Math.max(1, categories.length);
  const groupW = band * 0.72;
  const barW = groupW / Math.max(1, series.length);

  const parts: string[] = [];
  parts.push(`<rect width="${width}" height="${height}" fill="#ffffff"/>`);

  // Grid + label sumbu Y
  for (let i = 0; i <= ticks; i++) {
    const val = (max / ticks) * i;
    const y = yOf(val);
    parts.push(
      `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${(padL + plotW).toFixed(1)}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-width="1"/>`,
    );
    parts.push(
      `<text x="${padL - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-family="${FONT}" font-size="10" fill="#64748b">${o.percent ? `${nf(val)}%` : nf(val)}</text>`,
    );
  }

  // Batang
  categories.forEach((cat, ci) => {
    const bandStart = padL + band * ci + (band - groupW) / 2;
    cat.values.forEach((v, si) => {
      const x = bandStart + barW * si;
      const y = yOf(v);
      const h = Math.max(0, padT + plotH - y);
      const color = series[si]?.color ?? "#94a3b8";
      if (h > 0) {
        parts.push(
          `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(1, barW - 2).toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${color}"/>`,
        );
      }
      if (o.valueLabels && v > 0) {
        parts.push(
          `<text x="${(x + barW / 2).toFixed(1)}" y="${(y - 4).toFixed(1)}" text-anchor="middle" font-family="${FONT}" font-size="9" font-weight="700" fill="#334155">${nf(v)}</text>`,
        );
      }
    });

    // Label sumbu X
    const label = shorten(cat.label, o.rotate === false ? 12 : 18);
    const cx = padL + band * ci + band / 2;
    const ly = padT + plotH + 14;
    if (o.rotate === false) {
      parts.push(
        `<text x="${cx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" font-family="${FONT}" font-size="10" fill="#475569">${esc(label)}</text>`,
      );
    } else {
      parts.push(
        `<text x="${cx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="end" transform="rotate(-30 ${cx.toFixed(1)} ${ly.toFixed(1)})" font-family="${FONT}" font-size="10" fill="#475569">${esc(label)}</text>`,
      );
    }
  });

  // Garis dasar
  parts.push(
    `<line x1="${padL}" y1="${(padT + plotH).toFixed(1)}" x2="${(padL + plotW).toFixed(1)}" y2="${(padT + plotH).toFixed(1)}" stroke="#cbd5e1" stroke-width="1"/>`,
  );

  // Judul + legenda
  if (o.title) {
    parts.push(
      `<text x="${padL - 46}" y="24" font-family="${FONT}" font-size="14" font-weight="700" fill="#1e293b">${esc(o.title)}</text>`,
    );
  }
  if (series.length > 1) {
    let lx = width - padR;
    const ly = o.title ? 20 : 14;
    for (let i = series.length - 1; i >= 0; i--) {
      const s = series[i];
      parts.push(
        `<text x="${lx}" y="${ly}" text-anchor="end" font-family="${FONT}" font-size="11" fill="#475569">${esc(s.label)}</text>`,
      );
      lx -= esc(s.label).length * 6.2 + 18;
      parts.push(`<rect x="${lx}" y="${ly - 9}" width="10" height="10" rx="2" fill="${s.color}"/>`);
      lx -= 10;
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${parts.join("")}</svg>`;
}

type LineOpts = {
  width: number;
  height: number;
  xLabels: string[];
  series: { label: string; color: string; values: (number | null)[] }[];
  title?: string;
  percent?: boolean;
};

/** Grafik garis untuk tren (mendukung beberapa seri). */
export function lineChartSvg(o: LineOpts): string {
  const { width, height, xLabels, series } = o;
  const padT = o.title ? 52 : 22;
  const padB = 44;
  const padL = 56;
  const padR = 18;
  const plotW = Math.max(1, width - padL - padR);
  const plotH = Math.max(1, height - padT - padB);

  const allVals = series.flatMap((s) => s.values.filter((v): v is number => v !== null));
  const maxRaw = Math.max(0, ...allVals);
  const max = o.percent ? 100 : niceCeil(maxRaw);
  const ticks = 5;
  const n = Math.max(1, xLabels.length);
  const xOf = (i: number) => padL + (n === 1 ? plotW / 2 : (plotW * i) / (n - 1));
  const yOf = (v: number) => padT + plotH - (v / max) * plotH;

  const parts: string[] = [];
  parts.push(`<rect width="${width}" height="${height}" fill="#ffffff"/>`);

  for (let i = 0; i <= ticks; i++) {
    const val = (max / ticks) * i;
    const y = yOf(val);
    parts.push(
      `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${(padL + plotW).toFixed(1)}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-width="1"/>`,
    );
    parts.push(
      `<text x="${padL - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-family="${FONT}" font-size="10" fill="#64748b">${o.percent ? `${nf(val)}%` : nf(val)}</text>`,
    );
  }

  // Label sumbu X (dipangkas bila terlalu banyak)
  const step = Math.max(1, Math.ceil(n / 14));
  xLabels.forEach((lbl, i) => {
    if (i % step !== 0 && i !== n - 1) return;
    parts.push(
      `<text x="${xOf(i).toFixed(1)}" y="${(padT + plotH + 16).toFixed(1)}" text-anchor="middle" font-family="${FONT}" font-size="10" fill="#475569">${esc(shorten(lbl, 10))}</text>`,
    );
  });

  // Seri garis
  for (const s of series) {
    const segs: string[] = [];
    let open = false;
    s.values.forEach((v, i) => {
      if (v === null) {
        open = false;
        return;
      }
      const cmd = open ? "L" : "M";
      segs.push(`${cmd}${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`);
      open = true;
    });
    if (segs.length) {
      parts.push(
        `<path d="${segs.join(" ")}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`,
      );
    }
    // Titik pada data terakhir
    const lastIdx = [...s.values].map((v, i) => (v === null ? -1 : i)).filter((i) => i >= 0).pop();
    if (lastIdx !== undefined && lastIdx >= 0) {
      const v = s.values[lastIdx] as number;
      parts.push(`<circle cx="${xOf(lastIdx).toFixed(1)}" cy="${yOf(v).toFixed(1)}" r="2.5" fill="${s.color}"/>`);
    }
  }

  parts.push(
    `<line x1="${padL}" y1="${(padT + plotH).toFixed(1)}" x2="${(padL + plotW).toFixed(1)}" y2="${(padT + plotH).toFixed(1)}" stroke="#cbd5e1" stroke-width="1"/>`,
  );

  if (o.title) {
    parts.push(
      `<text x="${padL - 44}" y="24" font-family="${FONT}" font-size="14" font-weight="700" fill="#1e293b">${esc(o.title)}</text>`,
    );
  }
  // Legenda
  if (series.length > 1) {
    let lx = width - padR;
    const ly = o.title ? 20 : 14;
    for (let i = series.length - 1; i >= 0; i--) {
      const s = series[i];
      parts.push(
        `<text x="${lx}" y="${ly}" text-anchor="end" font-family="${FONT}" font-size="10" fill="#475569">${esc(shorten(s.label, 18))}</text>`,
      );
      lx -= shorten(s.label, 18).length * 5.6 + 16;
      parts.push(`<rect x="${lx}" y="${ly - 9}" width="10" height="3" rx="1.5" fill="${s.color}"/>`);
      lx -= 10;
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${parts.join("")}</svg>`;
}

type HBarOpts = {
  width: number;
  height: number;
  items: { label: string; value: number; color: string }[];
  title?: string;
  labelWidth?: number;
};

/** Grafik batang horizontal (untuk daftar item teratas). */
export function hBarChartSvg(o: HBarOpts): string {
  const { width, height, items } = o;
  const padT = o.title ? 40 : 16;
  const padB = 28;
  const padR = 70;
  const labelW = o.labelWidth ?? 180;
  const plotL = labelW + 8;
  const plotW = Math.max(1, width - plotL - padR);
  const rowH = Math.max(16, (height - padT - padB) / Math.max(1, items.length));
  const max = Math.max(1, ...items.map((it) => it.value));

  const parts: string[] = [];
  parts.push(`<rect width="${width}" height="${height}" fill="#ffffff"/>`);
  if (o.title) {
    parts.push(
      `<text x="10" y="24" font-family="${FONT}" font-size="13" font-weight="700" fill="#1e293b">${esc(o.title)}</text>`,
    );
  }

  items.forEach((it, i) => {
    const y = padT + rowH * i + rowH / 2;
    const w = (it.value / max) * plotW;
    parts.push(
      `<text x="${labelW}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-family="${FONT}" font-size="10" fill="#334155">${esc(shorten(it.label, 26))}</text>`,
    );
    parts.push(
      `<rect x="${plotL}" y="${(y - 6).toFixed(1)}" width="${Math.max(1, w).toFixed(1)}" height="12" rx="2" fill="${it.color}"/>`,
    );
    parts.push(
      `<text x="${(plotL + w + 6).toFixed(1)}" y="${(y + 3.5).toFixed(1)}" font-family="${FONT}" font-size="10" font-weight="700" fill="#475569">${nf(it.value)}</text>`,
    );
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${parts.join("")}</svg>`;
}
