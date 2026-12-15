import type { ReactNode } from "react";
import { AnimatedPct } from "@/components/AnimatedPct";

/** Kelas warna sesuai conditional formatting kapasitas. */
export function pctClass(pct: number | null): string {
  if (pct === null) return "cell-off";
  if (pct < 0.9) return "cell-ok";
  if (pct <= 0.99) return "cell-warn";
  return "cell-danger";
}

export function Stat({
  label,
  value,
  sub,
  pct,
  hint,
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  pct?: number | null;
  hint?: string;
}) {
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="text-xs font-semibold text-slate-500">{label}</div>
        {pct !== undefined && pct !== null && (
          <span className={`rounded px-1.5 py-0.5 text-[11px] ${pctClass(pct)}`}>
            <AnimatedPct value={pct} />
          </span>
        )}
      </div>
      <div className="mt-1 text-2xl font-bold text-slate-900">{value}</div>
      {sub && <div className="text-[11px] text-slate-500">{sub}</div>}
      {hint && <div className="mt-1 text-[10px] text-slate-400">{hint}</div>}
    </div>
  );
}
