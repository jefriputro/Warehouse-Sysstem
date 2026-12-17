"use client";

import { useState, useTransition } from "react";
import { fillOutgoingQtyPerPallet } from "@/app/outgoing/actions";
import { fmt, fmtInt } from "@/lib/format";
import { Warn } from "@/components/Tooltip";

export type UnregItem = {
  inventory_id: string;
  description: string | null;
  baris: number;
  ship_qty: number;
  first_date: string;
  last_date: string;
};

/**
 * Tombol pada kartu "Item Belum Terdaftar" + daftar seluruh item Outgoing yang
 * Qty/Palet-nya masih N/A, lengkap dengan isian untuk memperbaruinya.
 */
export function OutgoingUnregistered({ items }: { items: UnregItem[] }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  function save(inventoryId: string) {
    setErr(null);
    setMsg(null);
    const raw = (draft[inventoryId] ?? "").trim().replace(",", ".");
    const val = Number(raw);
    if (!raw || !Number.isFinite(val) || val <= 0) {
      setErr(`Inventory ID ${inventoryId}: isi Qty/Palet dengan angka lebih dari 0.`);
      return;
    }
    start(async () => {
      try {
        const res = await fillOutgoingQtyPerPallet(inventoryId, val);
        setDraft((d) => {
          const next = { ...d };
          delete next[inventoryId];
          return next;
        });
        setMsg(`Inventory ID ${inventoryId}: ${res.count} baris diperbarui (Qty/Palet = ${val}).`);
      } catch {
        setErr(`Inventory ID ${inventoryId}: gagal menyimpan.`);
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={!items.length}
        className="btn btn-ghost mt-2 w-full"
      >
        {items.length ? `Lihat & isi ${items.length} item belum terdaftar` : "Semua item terdaftar"}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 overflow-auto bg-black/50 p-4">
          <div className="card mx-auto mt-8 w-full max-w-4xl shadow-xl">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-3">
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  Item Belum Terdaftar — Qty/Palet N/A
                </h3>
                <p className="text-[11px] text-slate-500">
                  Dibaca dari <b>seluruh</b> data Outgoing (semua tanggal), bukan hanya periode terpilih. Isi
                  Qty/Palet lalu klik Simpan: semua baris dengan Inventory ID tersebut langsung dihitung ulang.
                </p>
              </div>
              <button className="btn btn-ghost" onClick={() => setOpen(false)}>
                Tutup
              </button>
            </div>

            <div className="max-h-[60vh] overflow-auto">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Inventory ID</th>
                    <th>Description</th>
                    <th className="text-right">Baris</th>
                    <th className="text-right">Total Ship Qty</th>
                    <th>Periode</th>
                    <th className="text-right">
                      Qty / Palet
                      <Warn text="Jumlah item per palet untuk Inventory ID ini. Dipakai menghitung ulang Palet = Ship Qty ÷ Qty/Palet pada seluruh baris Outgoing dengan Inventory ID tersebut." />
                    </th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {items.map((it) => (
                    <tr key={it.inventory_id}>
                      <td className="font-mono text-xs">{it.inventory_id}</td>
                      <td className="max-w-[260px] truncate" title={it.description ?? ""}>
                        {it.description}
                      </td>
                      <td className="text-right">{fmtInt(it.baris)}</td>
                      <td className="text-right">{fmt(it.ship_qty, 0)}</td>
                      <td className="text-[11px] text-slate-500">
                        {it.first_date === it.last_date
                          ? it.first_date
                          : `${it.first_date} → ${it.last_date}`}
                      </td>
                      <td className="text-right">
                        <input
                          inputMode="decimal"
                          className="inp text-right"
                          style={{ width: 96, padding: "0.2rem 0.35rem" }}
                          placeholder="mis. 1000"
                          value={draft[it.inventory_id] ?? ""}
                          onChange={(e) => setDraft((d) => ({ ...d, [it.inventory_id]: e.target.value }))}
                        />
                      </td>
                      <td>
                        <button
                          className="btn btn-primary px-2 py-0.5"
                          onClick={() => save(it.inventory_id)}
                          disabled={pending}
                        >
                          Simpan
                        </button>
                      </td>
                    </tr>
                  ))}
                  {!items.length && (
                    <tr>
                      <td colSpan={7} className="p-4 text-center text-slate-400">
                        Tidak ada item belum terdaftar.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 px-5 py-3">
              {msg && <span className="text-xs font-medium text-green-600">{msg}</span>}
              {err && <span className="text-xs font-medium text-rose-600">{err}</span>}
              <span className="ml-auto text-[11px] text-slate-400">
                Palet dihitung sebagai Ship Qty ÷ Qty/Palet; desimal dibulatkan 1 saat subtotal.
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
