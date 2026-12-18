"use client";

import { useState, useTransition } from "react";
import { fmtInt } from "@/lib/format";
import { saveItemSummary } from "@/app/item-summary/actions";
import { parsePaste } from "@/components/ItemSummaryPaster";

export type ItemSummaryRow = {
  id: number;
  rank_no: number;
  code: string | null;
  description: string | null;
  qty: string | null;
};

const CELL = "border border-slate-300 px-1.5 py-1";
const CELL_H = CELL + " font-semibold";

/** Susun ulang baris tabel menjadi teks siap-tempel (kolom dipisah TAB). */
const toPasteText = (rows: ItemSummaryRow[]) =>
  rows
    .map((r) => [r.code ?? "", r.description ?? "", r.qty === null ? "" : String(Number(r.qty))].join("\t"))
    .join("\n");

/**
 * Tabel item teratas satu gudang dengan mode edit.
 * Edit dilakukan dengan menempel data dari Excel (format sama seperti
 * Form Pengisian Harian): Code, Description, Qty dipisah TAB.
 * Data lama untuk tanggal + gudang ini akan diganti dengan hasil tempelan.
 */
export function ItemSummaryTable({
  date,
  warehouseId,
  warehouseName,
  headerColor,
  rows,
}: {
  date: string;
  warehouseId: number;
  warehouseName: string;
  headerColor: string;
  rows: ItemSummaryRow[];
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const parsed = parsePaste(text);

  function begin() {
    setText(toPasteText(rows)); // isi awal = data yang sedang tampil
    setErr(null);
    setEditing(true);
  }

  function save() {
    if (!parsed.length) {
      setErr("Minimal 1 baris terbaca (Code, Description, Qty dipisah TAB).");
      return;
    }
    start(async () => {
      await saveItemSummary(date, warehouseId, parsed);
      setEditing(false);
      setText("");
    });
  }

  return (
    <div className="overflow-hidden rounded-lg border border-slate-300 bg-white">
      <div
        className="relative flex flex-wrap items-center justify-center gap-x-2 px-3 py-1.5 text-center text-xs font-bold uppercase tracking-wide text-white"
        style={{ background: headerColor }}
      >
        <span>{warehouseName}</span>
        <span className="text-[10px] font-normal opacity-85">{rows.length} item</span>
        {!editing && (
          <button
            type="button"
            onClick={begin}
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded bg-white/25 px-2 py-0.5 text-[10px] font-semibold tracking-normal normal-case hover:bg-white/40"
          >
            Edit
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 text-slate-700">
              <th className={CELL_H + " w-8 text-center"}>No</th>
              <th className={CELL_H + " text-left"}>Code</th>
              <th className={CELL_H + " text-left"}>Desc</th>
              <th className={CELL_H + " whitespace-nowrap text-right"}>Qty</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="even:bg-slate-50">
                <td className={CELL + " text-center text-slate-500"}>{r.rank_no}</td>
                <td className={CELL + " font-mono"}>{r.code}</td>
                <td className={CELL + " max-w-[320px] truncate"} title={r.description ?? ""}>
                  {r.description}
                </td>
                <td className={CELL + " text-right font-medium tabular-nums"}>{fmtInt(r.qty)}</td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={4} className={CELL + " py-2 text-center text-[11px] text-slate-400"}>
                  Belum ada data untuk tanggal ini.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="space-y-2 border-t border-slate-200 bg-slate-50 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-slate-600">Edit data (tempel dari Excel)</span>
            <span className="text-[11px] text-slate-500">
              {parsed.length ? `${parsed.length} baris terbaca` : "tempel Code, Description, Qty (dipisah TAB)"}
            </span>
          </div>
          <textarea
            className="inp font-mono text-xs"
            rows={10}
            placeholder={"Code\tDescription\tQty\n13029\tGARAM DOLPIN @25KG\t240"}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-primary py-1 text-xs" onClick={save} disabled={pending}>
              {pending ? "Menyimpan…" : "Simpan"}
            </button>
            <button
              type="button"
              className="btn btn-ghost py-1 text-xs"
              onClick={() => {
                setEditing(false);
                setErr(null);
              }}
              disabled={pending}
            >
              Batal
            </button>
            {err && <span className="text-[11px] font-medium text-danger">{err}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
