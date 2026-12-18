"use client";

import { useState, useTransition } from "react";
import { saveItemSummary, type ItemRow } from "@/app/item-summary/actions";
import { Info } from "@/components/Tooltip";

type Wh = { id: number; name: string; code: string };

/** Urai teks tempelan dari Excel menjadi baris item. */
export function parsePaste(text: string): ItemRow[] {
  const out: ItemRow[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const parts = line.includes("\t") ? line.split("\t") : line.split(/\s{2,}/);
    const code = (parts[0] ?? "").trim();
    if (!code || /^(rank|no|code)$/i.test(code)) continue;
    const desc = (parts[1] ?? "").trim();
    const qtyRaw = (parts[2] ?? "").replace(/\./g, "").replace(",", ".").trim();
    const qty = qtyRaw === "" || Number.isNaN(Number(qtyRaw)) ? null : Number(qtyRaw);
    out.push({ code, description: desc || null, qty });
  }
  return out;
}

function PasteSlot({ index, today, warehouses }: { index: number; today: string; warehouses: Wh[] }) {
  const [date, setDate] = useState(today);
  const [whId, setWhId] = useState<number>(warehouses[0]?.id ?? 0);
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  const parsed = parsePaste(text);

  function save() {
    if (!whId || !parsed.length) {
      setMsg("Pilih gudang dan tempel data minimal 1 baris.");
      return;
    }
    start(async () => {
      await saveItemSummary(date, whId, parsed);
      setMsg(`${parsed.length} item tersimpan untuk ${date}.`);
      setText("");
      setTimeout(() => setMsg(null), 5000);
    });
  }

  return (
    <div className="rounded-lg border border-slate-200 p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-slate-600">Form {index + 1}</span>
        <input type="date" className="inp py-1 w-auto" value={date} onChange={(e) => setDate(e.target.value)} />
        <select className="inp py-1 w-auto" value={whId} onChange={(e) => setWhId(Number(e.target.value))}>
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
        <button className="btn btn-primary btn" onClick={save} disabled={pending}>
          {pending ? "Menyimpan…" : "Simpan"}
        </button>
        <span className="text-[11px] text-slate-500">
          {parsed.length ? `${parsed.length} baris terbaca` : "tempel dari Excel"}
        </span>
        {msg && <span className="text-[11px] font-medium text-green-600">{msg}</span>}
      </div>
      <textarea
        className="inp font-mono text-xs"
        rows={4}
        placeholder={"Code\tDescription\tQty\n13029\tGARAM DOLPIN @25KG\t240"}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
    </div>
  );
}

export function ItemSummaryPaster({ today, warehouses }: { today: string; warehouses: Wh[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="card">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
        <div>
          <div className="flex items-center text-sm font-bold text-slate-800">
            Form Pengisian Harian (paste dari Excel)
            <Info text="Tempel kolom Code, Description, Qty (dipisah TAB). Data lama pada tanggal & gudang yang sama akan diganti." />
          </div>
          <p className="text-[11px] text-slate-500">Satu form untuk satu tanggal &amp; gudang.</p>
        </div>
        <button className="btn btn-ghost" onClick={() => setOpen((v) => !v)}>
          {open ? "Tutup" : "Buka Form"}
        </button>
      </div>
      {open && !warehouses.length && (
        <div className="border-t border-slate-100 p-5 text-sm text-amber-600">
          Belum ada gudang. Tambahkan gudang di halaman Pengaturan.
        </div>
      )}
      {open && warehouses.length > 0 && (
        <div className="space-y-3 border-t border-slate-100 p-5">
          <PasteSlot index={0} today={today} warehouses={warehouses} />
        </div>
      )}
    </div>
  );
}
