"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ThemeToggle } from "@/components/theme";
import { WibClock } from "@/components/WibClock";

const items: { href: string; label: string; desc: string }[] = [
  { href: "/", label: "Dashboard", desc: "Kapasitas & Summary" },
  { href: "/recap", label: "Warehouse Condition Report", desc: "Laporan Kondisi Gudang" },
  { href: "/item-summary", label: "Item Summary", desc: "Top item per gudang" },
  { href: "/incoming", label: "Incoming", desc: "Barang masuk" },
  { href: "/outgoing", label: "Outgoing", desc: "Barang keluar" },
  { href: "/whu", label: "WHU", desc: "Daily input & acuan" },
  { href: "/master", label: "Product Master", desc: "DB & kategori palet" },
  { href: "/settings", label: "Pengaturan", desc: "Gudang, palet, kapasitas" },
];

const BRAND = (
  <>
    <div className="text-lg font-bold text-white">WHU</div>
    <div className="text-[11px] text-slate-400">Warehouse Dashboard 2026</div>
  </>
);

export function Nav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Tutup drawer otomatis setiap pindah halaman
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const renderItems = (onClick?: () => void) =>
    items.map((it) => {
      const active = it.href === "/" ? pathname === "/" : pathname.startsWith(it.href);
      return (
        <Link
          key={it.href}
          href={it.href}
          onClick={onClick}
          className={`block rounded-lg px-3 py-2 transition-colors ${
            active ? "bg-blue-600 text-white" : "hover:bg-slate-800 text-slate-300"
          }`}
        >
          <div className="text-sm font-semibold">{it.label}</div>
          <div className={`text-[11px] ${active ? "text-blue-100" : "text-slate-500"}`}>{it.desc}</div>
        </Link>
      );
    });

  return (
    <>
      {/* Sidebar — desktop */}
      <aside className="hidden md:flex md:flex-col w-60 shrink-0 bg-slate-900 text-slate-200 sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-slate-800">{BRAND}</div>
        <div className="border-b border-slate-800 px-4 py-3">
          <WibClock />
        </div>
        <nav className="flex-1 overflow-y-auto p-3 space-y-1">{renderItems()}</nav>
        <div className="border-t border-slate-800 p-3">
          <ThemeToggle />
        </div>
        <div className="border-t border-slate-800 px-3 py-2 text-[10px] text-slate-500">
          Sumber: Neon PostgreSQL · read/write
        </div>
      </aside>

      {/* Top bar — mobile */}
      <header className="md:hidden sticky top-0 z-40 flex h-14 items-center justify-between bg-slate-900 px-4 text-slate-100 shadow-md">
        <div className="leading-tight">{BRAND}</div>
        <div className="flex items-center gap-2">
          <WibClock compact />
          <ThemeToggle compact />
          <button
            type="button"
            aria-label="Buka menu"
            aria-expanded={open}
            onClick={() => setOpen(true)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 text-slate-200 active:bg-slate-800"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
        </div>
      </header>

      {/* Drawer — mobile */}
      {open && (
        <div className="md:hidden fixed inset-0 z-50">
          <div
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <aside className="absolute left-0 top-0 flex h-full w-64 max-w-[82%] flex-col bg-slate-900 text-slate-200 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div className="leading-tight">{BRAND}</div>
              <button
                type="button"
                aria-label="Tutup menu"
                onClick={() => setOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 active:bg-slate-800"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <line x1="6" y1="6" x2="18" y2="18" />
                  <line x1="18" y1="6" x2="6" y2="18" />
                </svg>
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {renderItems(() => setOpen(false))}
            </nav>
            <div className="border-t border-slate-800 p-3 text-[10px] text-slate-500">
              Sumber: Neon PostgreSQL · read/write
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
