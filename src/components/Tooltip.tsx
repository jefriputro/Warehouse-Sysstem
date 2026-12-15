"use client";

import { useState } from "react";

/**
 * Keterangan kecil yang muncul saat disentuh/di-klik/di-hover.
 * Dipakai pada header kolom agar penjelasan tiap field mudah dibaca.
 */
export function Info({ text, label }: { text: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex items-center align-middle">
      <button
        type="button"
        aria-label={label ?? "Keterangan"}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onBlur={() => setOpen(false)}
        className="ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full border border-slate-300 bg-white text-[10px] font-bold text-slate-500 hover:border-blue-500 hover:text-blue-600"
      >
        ?
      </button>
      {open && (
        <span className="absolute left-1/2 top-full z-50 mt-1 w-56 -translate-x-1/2 rounded-lg bg-[#0f172a] px-3 py-2 text-[11px] font-normal leading-snug text-white shadow-lg ring-1 ring-slate-700/60">
          {text}
        </span>
      )}
    </span>
  );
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
