"use client";

import { useState, useTransition } from "react";
import { updateCapacity, updateCapacityCounts } from "@/app/whu/actions";
import type { CapacityConfig } from "@/lib/queries";
import { fmtInt } from "@/lib/format";
import { Info } from "@/components/Tooltip";

export function CapacityEditor({ rows }: { rows: CapacityConfig[] }) {
  const [draft, setDraft] = useState<Record<number, string>>({});
  const [counts, setCounts] = useState<Record<number, boolean>>({});
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  const valueOf = (r: CapacityConfig) => draft[r.id] ?? String(r.capacity_value ?? "");
  const countsOf = (r: CapacityConfig) => counts[r.id] ?? r.counts_in_total;

  const dirtyVal = rows.filter(
    (r) => draft[r.id] !== undefined && draft[r.id] !== String(r.capacity_value ?? ""),
  );
  const dirtyCounts = rows.filter((r) => counts[r.id] !== undefined && counts[r.id] !== r.counts_in_total);
  const total = dirtyVal.length + dirtyCounts.length;

  function save() {
    if (!total) return;
    const lines = [
      ...dirtyVal.map(
        (r) => `• ${r.warehouse_name} / ${r.label}: ${fmtInt(r.capacity_value)} → ${fmtInt(valueOf(r))}`,
      ),
      ...dirtyCounts.map(
        (r) =>
          `• ${r.warehouse_name} / ${r.label}: ${r.counts_in_total ? "ikut" : "tidak ikut"} total gudang → ${countsOf(r) ? "ikut" : "tidak ikut"}`,
      ),
    ].join("\n");
    const ok = window.confirm(
      `PERINGATAN!\n\nMengubah angka acuan / keikutsertaan lokasi akan memengaruhi perhitungan % kapasitas semua tanggal (termasuk data historis).\n\n${lines}\n\nLanjutkan?`,
    );
    if (!ok) return;
    start(async () => {
      for (const r of dirtyVal) {
        await updateCapacity(r.id, Number(valueOf(r)));
      }
      for (const r of dirtyCounts) {
        await updateCapacityCounts(r.id, countsOf(r));
      }
      setDraft({});
      setCounts({});
      setMsg(`${total} perubahan diperbarui.`);
      setTimeout(() => setMsg(null), 4000);
    });
  }

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
        <div>
          <h2 className="text-sm font-bold text-slate-800">Angka Acuan Kapasitas (bukan input harian)</h2>
          <p className="text-[11px] text-slate-500">
            Ubah acuan PP / In Loc. Perubahan berlaku untuk semua tanggal dan akan memunculkan peringatan.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {msg && <span className="text-xs font-medium text-green-600">{msg}</span>}
          <button className="btn btn-ghost" onClick={save} disabled={pending || !total}>
            {pending ? "Menyimpan…" : `Simpan Acuan${total ? ` (${total})` : ""}`}
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="tbl">
          <thead>
            <tr>
              <th>Gudang</th>
              <th>Lokasi</th>
              <th>Label</th>
              <th>Satuan</th>
            <th className="text-right">Acuan Sekarang</th>
            <th className="text-right">Acuan Baru</th>
            <th className="text-center">
              Masuk Gudang
              <Info text="Jika dicentang, kapasitas & WHU lokasi ini ikut dijumlahkan ke total gudangnya. Contoh: Dry C tidak ikut agar acuan Gudang Dry = area AB (1.744) sesuai Excel." />
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const on = countsOf(r);
            return (
              <tr key={r.id}>
                <td>{r.warehouse_name}</td>
                <td className="font-mono text-xs">{r.location_code}</td>
                <td>{r.label}</td>
                <td>{r.unit}</td>
                <td className="text-right font-semibold">{fmtInt(r.capacity_value)}</td>
                <td className="text-right">
                  <input
                    inputMode="decimal"
                    className="inp text-right"
                    style={{ width: 100, padding: "0.2rem 0.35rem" }}
                    value={valueOf(r)}
                    onChange={(e) => setDraft((d) => ({ ...d, [r.id]: e.target.value }))}
                  />
                </td>
                <td className="text-center">
                  <input
                    type="checkbox"
                    className="h-4 w-4 cursor-pointer accent-blue-600 align-middle"
                    checked={on}
                    onChange={(e) => setCounts((d) => ({ ...d, [r.id]: e.target.checked }))}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
        </table>
      </div>
    </div>
  );
}
