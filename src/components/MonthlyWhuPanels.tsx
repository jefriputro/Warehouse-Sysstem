import { fmt, fmtInt, fmtPct } from "@/lib/format";
import { pctClass } from "@/components/Stat";
import { AnimatedPct } from "@/components/AnimatedPct";

export type WhuDay = {
  date: string; // YYYY-MM-DD
  cap: number;
  whu: number;
  sisa: number;
  pct: number | null;
};

export type WhuPanel = {
  code: string;
  name: string;
  grp: string | null;
  days: WhuDay[];
  avgCap: number;
  avgWhu: number;
  avgSisa: number;
  avgPct: number | null;
  peakPct: number | null;
  minPct: number | null;
};

/** Warna identitas tiap gudang (konsisten dengan grafik dashboard). */
const COLORS: Record<string, { from: string; to: string }> = {
  DRY: { from: "#ED7D31", to: "#C55A11" },
  FROZEN: { from: "#2E75B6", to: "#1E5A91" },
  AC: { from: "#14B8A6", to: "#0F766E" },
  PLATINUM: { from: "#70AD47", to: "#548235" },
  SB3: { from: "#E53935", to: "#B71C1C" },
};
const FALLBACK = { from: "#64748B", to: "#334155" };

export function whColor(code: string): string {
  return (COLORS[code] ?? FALLBACK).from;
}

const SHORT: Record<string, string> = {
  DRY: "Gudang Dry",
  FROZEN: "Gudang Frozen",
  AC: "Gudang AC",
  PLATINUM: "Gudang Platinum",
  SB3: "SB3 / Sinarbuduran 3",
};

export function whShort(code: string, name: string): string {
  return SHORT[code] ?? name.replace(/^Gudang\s+/i, "");
}

const dayFmt = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  timeZone: "UTC",
});
const wdFmt = new Intl.DateTimeFormat("id-ID", { weekday: "short", timeZone: "UTC" });
const wdFullFmt = new Intl.DateTimeFormat("id-ID", { weekday: "long", timeZone: "UTC" });

const dayLabel = (iso: string) => dayFmt.format(new Date(`${iso}T00:00:00Z`));
const wdLabel = (iso: string) => wdFmt.format(new Date(`${iso}T00:00:00Z`));
const wdFull = (iso: string) => wdFullFmt.format(new Date(`${iso}T00:00:00Z`));

const isWeekend = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return d === 0 || d === 6;
};
const weekKey = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};

const FOOT_CLS = "sticky bottom-0 z-10 px-1 py-1.5 font-bold";
const FOOT_NUM = FOOT_CLS + " text-right";

/** Kartu ringkas satu gudang: baris harian + baris rata-rata. */
function PanelCard({ panel }: { panel: WhuPanel }) {
  const c = COLORS[panel.code] ?? FALLBACK;
  let prevWeek: string | null = null;

  return (
    <div className="card flex min-w-0 flex-col overflow-hidden">
      {/* Header berwarna per gudang */}
      <div
        className="px-3 py-2 text-white"
        style={{ background: `linear-gradient(135deg, ${c.from}, ${c.to})` }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="truncate text-sm font-bold" title={panel.name}>
            {whShort(panel.code, panel.name)}
          </div>
          <span className="shrink-0 rounded bg-white/25 px-1.5 py-0.5 text-[11px] font-bold">
            <AnimatedPct value={panel.avgPct} from={panel.avgPct ?? 0} empty="-" />
          </span>
        </div>
        <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-white/85">
          <span>Puncak {panel.peakPct !== null ? fmtPct(panel.peakPct) : "-"}</span>
          <span>Min {panel.minPct !== null ? fmtPct(panel.minPct) : "-"}</span>
          <span>{fmtInt(panel.days.length)} hari</span>
        </div>
      </div>

      {/* Tabel harian + rata-rata */}
      <div className="max-h-[560px] overflow-auto">
        <table className="tbl tbl-tight">
          <thead>
            <tr>
              <th className="px-1">Tanggal</th>
              <th className="px-1 text-right">PP</th>
              <th className="px-1 text-right">WHU</th>
              <th className="px-1 text-right">Sisa</th>
              <th className="px-1 text-right">%</th>
            </tr>
          </thead>
          <tbody>
            {panel.days.map((d) => {
              const wk = weekKey(d.date);
              const weekStart = prevWeek !== null && prevWeek !== wk;
              prevWeek = wk;
              const weekend = isWeekend(d.date);
              return (
                <tr
                  key={d.date}
                  className={weekend ? "bg-amber-50/50" : undefined}
                  title={`${wdFull(d.date)}, ${dayLabel(d.date)}`}
                >
                  <td
                    className="px-1"
                    style={weekStart ? { borderTop: "2px solid #cbd5e1" } : undefined}
                  >
                    <span className="mr-0.5 inline-block w-[20px] text-[9px] font-semibold text-slate-400">
                      {wdLabel(d.date)}
                    </span>
                    <span className={weekend ? "font-semibold text-amber-700" : ""}>
                      {dayLabel(d.date)}
                    </span>
                  </td>
                  <td className="px-1 text-right" style={weekStart ? { borderTop: "2px solid #cbd5e1" } : undefined}>
                    {d.cap > 0 ? fmtInt(d.cap) : "—"}
                  </td>
                  <td className="px-1 text-right" style={weekStart ? { borderTop: "2px solid #cbd5e1" } : undefined}>
                    {fmtInt(d.whu)}
                  </td>
                  <td
                    className={`px-1 text-right ${d.sisa < 0 ? "font-semibold text-rose-600" : "text-slate-600"}`}
                    style={weekStart ? { borderTop: "2px solid #cbd5e1" } : undefined}
                  >
                    {fmtInt(d.sisa)}
                  </td>
                  <td className="px-1 text-right" style={weekStart ? { borderTop: "2px solid #cbd5e1" } : undefined}>
                    <span className={`inline-block min-w-[38px] rounded px-1 py-0.5 text-[10px] ${pctClass(d.pct)}`}>
                      {d.pct !== null ? fmtPct(d.pct) : "—"}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="text-white">
              <td className={FOOT_CLS} style={{ background: c.to }}>
                Rata-rata
              </td>
              <td className={FOOT_NUM} style={{ background: c.to }}>
                {fmt(panel.avgCap, 1)}
              </td>
              <td className={FOOT_NUM} style={{ background: c.to }}>
                {fmt(panel.avgWhu, 1)}
              </td>
              <td className={FOOT_NUM} style={{ background: c.to }}>
                {fmt(panel.avgSisa, 1)}
              </td>
              <td className={FOOT_NUM} style={{ background: c.to }}>
                <span className={`inline-block min-w-[38px] rounded px-1 py-0.5 text-[10px] ${pctClass(panel.avgPct)}`}>
                  {panel.avgPct !== null ? fmtPct(panel.avgPct) : "—"}
                </span>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

/** Grid kartu bulanan semua gudang. */
export function MonthlyWhuPanels({ panels }: { panels: WhuPanel[] }) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
      {panels.map((p) => (
        <PanelCard key={p.code} panel={p} />
      ))}
    </div>
  );
}
