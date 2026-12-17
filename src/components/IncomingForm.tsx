"use client";

import { useState, useTransition } from "react";
import { addIncomingBulk, type IncomingInput } from "@/app/incoming/actions";
import { Info, Warn } from "@/components/Tooltip";

/** Urutan kolom persis seperti header sheet Incoming di Excel. */
const HEADERS = [
  "Date",
  "PO",
  "Code",
  "Description",
  "Qty",
  "Qty / Palet",
  "Note",
  "Warehouse",
  "D/F",
] as const;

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
    if (out.length === 0 && /^(date|tanggal)$/i.test(cols[0] ?? "")) continue; // buang baris header
    out.push(cols);
  }
  return out;
}

function toInput(r: string[], fallbackDate: string): IncomingInput {
  const g = (i: number) => (r[i] ?? "").trim();
  return {
    date: normDate(g(0)) ?? fallbackDate,
    po: g(1),
    code: g(2),
    description: g(3) || null,
    qty: numOrNull(g(4)),
    qty_per_pallet: numOrNull(g(5)),
    note: g(6) || null,
    wh: g(7) || null,
    d_f: g(8) || null,
  };
}

function palet(r: string[]): number | null {
  const qty = numOrNull(r[4] ?? "");
  const per = numOrNull(r[5] ?? "");
  return qty !== null && per ? qty / per : null;
}

export function IncomingForm({
  today,
  whOptions,
  noteOptions,
  dfOptions,
}: {
  today: string;
  whOptions: string[];
  noteOptions: string[];
  dfOptions: string[];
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
    const bad = inputs.filter((r) => !r.po || !r.code).length;
    if (bad) {
      setErr(`${bad} baris belum lengkap — PO dan Code wajib diisi.`);
      return;
    }
    start(async () => {
      try {
        await addIncomingBulk(inputs);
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
            Input Incoming (tempel dari Excel)
            <Info text="Salin blok data dari sheet Incoming di Excel lalu tempel (Ctrl+V) ke kotak di bawah. Urutan kolom mengikuti header. Setiap sel masih dapat diedit sebelum disimpan. Qty/Palet kosong = item belum terdaftar di database." />
          </div>
          <p className="text-[11px] text-slate-500">
            Urutan kolom: Date · PO · Code · Description · Qty · Qty / Palet · Note · Warehouse · D/F
            (kolom Palet dihitung otomatis).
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
                "2026-12-13\tPO-0001\t13029\tGARAM DOLPIN @25KG\t240\t1000\tLOKAL\tSDA-CT\tDRY"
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
                      Palet <Info text="Otomatis = Qty ÷ Qty/Palet. Desimal dihitung 1 saat subtotal." />
                    </th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, ri) => {
                    const pl = palet(r);
                    return (
                      <tr key={ri}>
                        <td className="text-slate-400">{ri + 1}</td>
                        {HEADERS.map((_, ci) => (
                          <td key={ci} className="p-0.5">
                            <input
                              className="inp min-w-[90px] py-0.5 text-xs"
                              value={r[ci] ?? ""}
                              list={ci === 6 ? "in-note" : ci === 7 ? "in-wh" : ci === 8 ? "in-df" : undefined}
                              onChange={(e) => setCell(ri, ci, e.target.value)}
                            />
                          </td>
                        ))}
                        <td className="text-right text-xs">
                          {pl === null ? (
                            <>
                              <span className="text-amber-600">N/A</span>
                              <Warn text="Qty/Palet kosong atau N/A — item belum ada di database, jadi palet baris ini belum bisa dihitung. Total otomatis berubah setelah Qty/Palet dilengkapi." />
                            </>
                          ) : (
                            <>
                              {pl.toFixed(3)}
                              <span className="ml-1 text-[10px] text-slate-400">({Math.ceil(pl)})</span>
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

          <datalist id="in-note">
            {noteOptions.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
          <datalist id="in-wh">
            {whOptions.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
          <datalist id="in-df">
            {dfOptions.map((o) => (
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
