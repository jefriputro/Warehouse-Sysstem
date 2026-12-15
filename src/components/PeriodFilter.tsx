"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

type Mode = "daily" | "weekly" | "monthly" | "yearly" | "custom";

const MODES: { id: Mode; label: string }[] = [
  { id: "daily", label: "Harian" },
  { id: "weekly", label: "Mingguan" },
  { id: "monthly", label: "Bulanan" },
  { id: "yearly", label: "Tahunan" },
  { id: "custom", label: "Rentang" },
];

/** Filter periode: harian / mingguan / bulanan / tahunan / pilih rentang tanggal. */
export function PeriodFilter({
  mode,
  anchor,
  from,
  to,
  allowYearly = false,
}: {
  mode: Mode;
  anchor: string;
  from: string;
  to: string;
  /** Tampilkan opsi Tahunan (mis. di halaman Warehouse Condition Report). */
  allowYearly?: boolean;
}) {
  const shown = allowYearly ? MODES : MODES.filter((m) => m.id !== "yearly");
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();

  function push(patch: Record<string, string>) {
    const params = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) params.set(k, v);
      else params.delete(k);
    }
    start(() => router.push(`${pathname}?${params.toString()}`));
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 bg-white">
        {shown.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => push({ mode: m.id })}
            className={`px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === m.id ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {mode === "custom" ? (
        <div className="flex items-center gap-1 text-xs">
          <input
            type="date"
            defaultValue={from}
            onChange={(e) => push({ from: e.target.value })}
            className="inp py-1.5"
          />
          <span className="text-slate-400">s/d</span>
          <input
            type="date"
            defaultValue={to}
            onChange={(e) => push({ to: e.target.value })}
            className="inp py-1.5"
          />
        </div>
      ) : (
        <input
          type="date"
          defaultValue={anchor}
          onChange={(e) => push({ anchor: e.target.value })}
          className="inp py-1.5 w-auto"
        />
      )}

      {pending && <span className="text-xs text-slate-400">memuat…</span>}
    </div>
  );
}
