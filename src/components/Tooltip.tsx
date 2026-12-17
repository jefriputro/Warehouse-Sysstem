"use client";

import { useState } from "react";

/**
 * Keterangan kecil yang muncul saat disentuh/di-klik/di-hover.
 * tone "info" = tanda tanya abu-abu, tone "warn" = tanda seru kuning (peringatan).
 */
function Mark({
  tone,
  text,
  label,
}: {
  tone: "info" | "warn";
  text: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const warn = tone === "warn";
  return (
    <span className="relative inline-flex items-center align-middle">
      <button
        type="button"
        aria-label={label ?? (warn ? "Peringatan" : "Keterangan")}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onBlur={() => setOpen(false)}
        className={
          warn
            ? "ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full border border-amber-400 bg-amber-100 text-[10px] font-bold text-amber-700 hover:border-amber-500 hover:bg-amber-200"
            : "ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full border border-slate-300 bg-white text-[10px] font-bold text-slate-500 hover:border-blue-500 hover:text-blue-600"
        }
      >
        {warn ? "!" : "?"}
      </button>
      {open && (
        <span className="absolute left-1/2 top-full z-50 mt-1 w-56 -translate-x-1/2 rounded-lg bg-[#0f172a] px-3 py-2 text-[11px] font-normal leading-snug text-white shadow-lg ring-1 ring-slate-700/60">
          {text}
        </span>
      )}
    </span>
  );
}

/** Ikon keterangan (tanda tanya). */
export function Info({ text, label }: { text: string; label?: string }) {
  return <Mark tone="info" text={text} label={label} />;
}

/** Ikon peringatan (tanda seru) untuk data yang masih N/A / belum ada di database. */
export function Warn({ text, label }: { text: string; label?: string }) {
  return <Mark tone="warn" text={text} label={label} />;
}

/** Label header tabel + ikon keterangan. */
export function Th({ children, help }: { children: React.ReactNode; help?: string }) {
  return (
    <th>
      {children}
      {help && <Info text={help} />}
    </th>
  );
}
