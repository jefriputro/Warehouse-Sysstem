"use client";

import { useEffect, useState } from "react";

export type Theme = "light" | "dark";

const STORAGE_KEY = "whu-theme";
const listeners = new Set<() => void>();

/** Tema aktif dibaca dari atribut data-theme pada <html>. */
export function getTheme(): Theme {
  if (typeof document === "undefined") return "light";
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function setTheme(theme: Theme) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    /* abaikan bila localStorage tidak tersedia */
  }
  listeners.forEach((fn) => fn());
}

export function toggleTheme() {
  setTheme(getTheme() === "dark" ? "light" : "dark");
}

/** Berlangganan tema aktif agar komponen client ikut render ulang. */
export function useTheme(): Theme {
  const [theme, setLocal] = useState<Theme>("light");
  useEffect(() => {
    const sync = () => setLocal(getTheme());
    sync();
    listeners.add(sync);
    return () => {
      listeners.delete(sync);
    };
  }, []);
  return theme;
}

export type ChartColors = {
  grid: string;
  axis: string;
  axisLine: string;
  label: string;
  labelMuted: string;
  neutral: string;
  cursor: string;
  tooltipBg: string;
  tooltipBorder: string;
  tooltipText: string;
};

const LIGHT: ChartColors = {
  grid: "#e2e8f0",
  axis: "#64748b",
  axisLine: "#cbd5e1",
  label: "#334155",
  labelMuted: "#475569",
  neutral: "#cbd5e1",
  cursor: "rgba(148,163,184,0.12)",
  tooltipBg: "#ffffff",
  tooltipBorder: "#e2e8f0",
  tooltipText: "#0f172a",
};

const DARK: ChartColors = {
  grid: "#26344b",
  axis: "#9fb2cc",
  axisLine: "#324158",
  label: "#e6edf6",
  labelMuted: "#b6c6db",
  neutral: "#475569",
  cursor: "rgba(148,163,184,0.18)",
  tooltipBg: "#16202f",
  tooltipBorder: "#2a3a56",
  tooltipText: "#e6edf6",
};

/** Warna grid, sumbu, label, dan tooltip grafik yang menyesuaikan tema. */
export function useChartColors(): ChartColors {
  return useTheme() === "dark" ? DARK : LIGHT;
}

function SunIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
    </svg>
  );
}

/** Tombol pengalih tema terang/gelap. */
export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const dark = useTheme() === "dark";
  const label = dark ? "Mode Terang" : "Mode Gelap";

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={label}
        title={label}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 text-slate-200 active:bg-slate-800"
      >
        {dark ? <SunIcon /> : <MoonIcon />}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-700 px-3 py-2 text-slate-200 transition-colors hover:bg-slate-800"
    >
      <span className="flex items-center gap-2 text-xs font-semibold">
        {dark ? <SunIcon /> : <MoonIcon />}
        {label}
      </span>
      <span className={`relative h-4 w-8 shrink-0 rounded-full transition-colors ${dark ? "bg-blue-600" : "bg-slate-700"}`}>
        <span
          className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all duration-300 ${dark ? "left-4" : "left-0.5"}`}
        />
      </span>
    </button>
  );
}
