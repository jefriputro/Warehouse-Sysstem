"use client";

import { useState, useTransition } from "react";
import { addOutgoingBulk, type OutgoingInput } from "@/app/outgoing/actions";
import { Info } from "@/components/Tooltip";

/** Urutan kolom persis seperti header sheet Outgoing di Excel. */
const HEADERS = [
  "Order Nbr.",
  "Date",
  "Requested On",
  "Status",
  "Warehouse",
  "Type Storage",
  "Inventory ID",
  "Description",
  "Customer Name",
  "Order Qty",
  "Ship Qty",
  "UOM",
  "Shipment Nbr.",
  "Route Nbr",
  "Customor",
  "Shipping Zone",
  "License Nbr.",
  "Qty/Palet",
] as const;

// Kolom teks/angka yang dapat diisi (18 kolom), sejajar dengan HEADERS di atas.
const NCOLS = HEADERS.length;

function numOrNull(v: string): number | null {
  let t = (v ?? "").trim();
  if (!t || /^n\/?a$/i.test(t)) return null;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** Normalisasi tanggal: dukung YYYY-MM-DD, serial Excel, dan format umum. */
function normDate(v: string): string | null {
  const t = (v ?? "").trim();
  if (!t) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  if (/^\d+(\.\d+)?$/.test(t)) {
    const serial = Number(t);
    if (serial > 20000 && serial < 80000) {
      const ms = Math.round((serial - 25569) * 86400 * 1000);
      return new Date(ms).toISOString().slice(0, 10);
    }
  }
  const d = new Date(t);
  if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return null;
}

/** Urai teks tempelan (TSV) menjadi baris-baris kolom. */
function parseBlock(text: string): string[][] {
  const out: string[][] = [];
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    const cols = raw.split("\t").map((c) => c.trim());
    if (out.length === 0 && /order\s*nbr/i.test(cols[0] ?? "")) continue; // buang baris header
    out.push(cols);
  }
  return out;
}

function toInput(r: string[], fallbackDate: string): OutgoingInput {
  const g = (i: number) => (r[i] ?? "").trim();
  return {
    order_nbr: g(0),
    date: normDate(g(1)) ?? fallbackDate,
    requested_on: normDate(g(2)),
    status: g(3) || null,
    warehouse: g(4) || null,
    tipe_storage: g(5) || null,
    inventory_id: g(6),
    description: g(7) || null,
    customer_name: g(8) || null,
    order_qty: numOrNull(g(9)),
    ship_qty: numOrNull(g(10)),
    uom: g(11) || null,
    shipment_nbr: g(12) || null,
    route_nbr: g(13) || null,
    customer: g(14) || null,
    shipping_zone: g(15) || null,
    license_nbr: g(16) || null,
    qty_per_pallet: numOrNull(g(17)),
  };
}

function qtyPalet(r: string[]): number | null {
  const ship = numOrNull(r[10] ?? "");
  const per = numOrNull(r[17] ?? "");
  return ship !== null && per ? ship / per : null;
}

export function OutgoingForm({
  today,
  uomOptions,
  whOptions,
  statusOptions,
}: {
  today: string;
  uomOptions: string[];
  whOptions: string[];
  statusOptions: string[];
}) {
  const [open, setOpen] = useState(true);
  const [raw, setRaw] = useState("");
  const [rows, setRows] = useState<string[][]>([]);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  function loadPaste(text: string) {
    setRaw(text);
    setRows(parseBlock(text));
  }

  function setCell(ri: number, ci: number, value: string) {
    setRows((prev) => {
      const next = prev.map((r) => r.slice());
      const row = next[ri] ?? [];
      while (row.length < NCOLS) row.push("");
      row[ci] = value;
      next[ri] = row;
      return next;
    });
  }

  function addEmptyRow() {
    setRows((prev) => [...prev, Array<string>(NCOLS).fill("")]);
  }

  function removeRow(ri: number) {
    setRows((prev) => prev.filter((_, i) => i !== ri));
  }

  function clearAll() {
    setRaw("");
    setRows([]);
    setErr(null);
    setMsg(null);
  }

  function save() {
    setErr(null);
    if (!rows.length) {
      setErr("Belum ada baris. Tempel data dari Excel terlebih dahulu.");
      return;
    }
    const inputs = rows.map((r) => toInput(r, today));
    const bad = inputs.filter((r) => !r.order_nbr || !r.inventory_id).length;
    if (bad) {
      setErr(`${bad} baris belum lengkap — Order Nbr. dan Inventory ID wajib diisi.`);
      return;
    }
    start(async () => {
      try {
        await addOutgoingBulk(inputs);
        setMsg(`${inputs.length} baris berhasil disimpan.`);
        setRaw("");
        setRows([]);
        setTimeout(() => setMsg(null), 5000);
      } catch {
        setErr("Gagal menyimpan. Periksa kembali format data (terutama tanggal).");
      }
    });
  }

  return (
    <div className="card">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
        <div>
          <div className="flex items-center text-sm font-bold text-slate-800">
            Input Outgoing (tempel dari Excel)
            <Info text="Salin blok data dari sheet Outgoing di Excel lalu tempel (Ctrl+V) ke kotak di bawah. Urutan kolom mengikuti header. Setiap sel masih dapat diedit sebelum disimpan." />
          </div>
          <p className="text-[11px] text-slate-500">
            Urutan kolom: Order Nbr. · Date · Requested On · Status · Warehouse · Type Storage · Inventory ID ·
            Description · Customer Name · Order Qty · Ship Qty · UOM · Shipment Nbr. · Route Nbr · Customor ·
            Shipping Zone · License Nbr. · Qty/Palet (kolom Qty Palet dihitung otomatis).
          </p>
        </div>
        <button className="btn btn-ghost" onClick={() => setOpen((v) => !v)}>
          {open ? "Tutup" : "Buka"}
        </button>
      </div>

      {open && (
        <div className="space-y-4 border-t border-slate-100 p-5">
          <div>
            <label className="text-xs font-semibold text-slate-600">
              Tempel data di sini (Ctrl+V) — dipisah TAB seperti hasil copy dari Excel
            </label>
            <textarea
              className="inp mt-1 font-mono text-xs"
              rows={5}
              placeholder={
                "SO-0001\t2026-12-13\t2026-12-12\tCompleted\tSDA-CT\tDRY\t13029\tGARAM DOLPIN\tToko A\t100\t100\tZAK\tSHP-1\tR-01\tToko A\tZone 1\tLIC-1\t1000"
              }
              value={raw}
              onChange={(e) => loadPaste(e.target.value)}
            />
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
              <button className="btn btn-ghost" onClick={addEmptyRow}>+ Baris kosong</button>
              <button className="btn btn-ghost" onClick={clearAll}>Bersihkan</button>
              <span>{rows.length ? `${rows.length} baris terbaca` : "belum ada data"}</span>
            </div>
          </div>

          {rows.length > 0 && (
            <div className="max-h-[55vh] overflow-auto rounded-lg border border-slate-200">
              <table className="tbl">
                <thead>
                  <tr>
                    <th className="w-8">#</th>
                    {HEADERS.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                    <th className="text-right">
                      Qty Palet <Info text="Otomatis = Ship Qty ÷ Qty/Palet. Desimal dihitung 1 saat subtotal." />
                    </th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, ri) => {
                    const qp = qtyPalet(r);
                    return (
                      <tr key={ri}>
                        <td className="text-slate-400">{ri + 1}</td>
                        {HEADERS.map((_, ci) => (
                          <td key={ci} className="p-0.5">
                            <input
                              className="inp min-w-[90px] py-0.5 text-xs"
                              value={r[ci] ?? ""}
                              list={ci === 3 ? "ou-status" : ci === 4 ? "ou-wh" : ci === 11 ? "ou-uom" : undefined}
                              onChange={(e) => setCell(ri, ci, e.target.value)}
                            />
                          </td>
                        ))}
                        <td className="text-right text-xs">
                          {qp === null ? (
                            <span className="text-amber-600">N/A</span>
                          ) : (
                            <>
                              {qp.toFixed(3)}
                              <span className="ml-1 text-[10px] text-slate-400">({Math.ceil(qp)})</span>
                            </>
                          )}
                        </td>
                        <td>
                          <button className="btn btn-danger px-2 py-0.5" onClick={() => removeRow(ri)}>
                            ×
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <datalist id="ou-uom">
            {uomOptions.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
          <datalist id="ou-wh">
            {whOptions.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
          <datalist id="ou-status">
            {statusOptions.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>

          <div className="flex items-center gap-3">
            <button className="btn btn-primary" onClick={save} disabled={pending}>
              {pending ? "Menyimpan…" : `Simpan Semua${rows.length ? ` (${rows.length})` : ""}`}
            </button>
            {msg && <span className="text-xs font-medium text-green-600">{msg}</span>}
            {err && <span className="text-xs font-medium text-rose-600">{err}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
