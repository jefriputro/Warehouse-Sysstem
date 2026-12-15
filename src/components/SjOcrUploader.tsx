"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveSjRows } from "@/app/sj-progress/actions";
import { parseRekap, type OcrWord, type SjRow } from "@/lib/sj";
import { Info } from "@/components/Tooltip";

const EMPTY: SjRow = {
  customer: null,
  jenis_kendaraan: null,
  order_nbr: "",
  source_site: null,
  description: null,
};

/** Unggah screenshot rekap kirim → OCR di browser → tabel terisi otomatis & dapat diedit. */
export function SjOcrUploader({ today }: { today: string }) {
  const router = useRouter();
  const [tanggal, setTanggal] = useState(today);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [rows, setRows] = useState<SjRow[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function pick(f: File | null) {
    setFile(f);
    setRows([]);
    setErr(null);
    setMsg(null);
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return f ? URL.createObjectURL(f) : null;
    });
  }

  async function runOcr() {
    if (!file) {
      setErr("Pilih gambar rekap kirim terlebih dahulu.");
      return;
    }
    setBusy(true);
    setErr(null);
    setMsg(null);
    setProgress(0);
    setStage("menyiapkan model OCR…");
    try {
      const mod = (await import("tesseract.js")) as unknown as typeof import("tesseract.js") & {
        default?: typeof import("tesseract.js");
      };
      const Tesseract = mod.default ?? mod;
      const worker = await Tesseract.createWorker("eng", undefined, {
        logger: (m) => {
          if (m.status) setStage(m.status);
          if (typeof m.progress === "number") setProgress(Math.round(m.progress * 100));
        },
      });
      const { data } = await worker.recognize(file, {}, { blocks: true, text: true });
      await worker.terminate();

      const words: OcrWord[] = [];
      for (const b of data.blocks ?? []) {
        for (const p of b.paragraphs ?? []) {
          for (const l of p.lines ?? []) {
            for (const w of l.words ?? []) {
              if (w.text.trim()) {
                words.push({ text: w.text, x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 });
              }
            }
          }
        }
      }
      const parsed = parseRekap(words, data.text);
      setRows(parsed);
      if (!parsed.length) {
        setErr("Tidak ada nomor surat jalan yang terbaca. Coba gambar yang lebih jelas, atau tambah baris manual.");
      }
    } catch (e) {
      setErr("Gagal menjalankan OCR: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setStage("");
      setBusy(false);
    }
  }

  function setCell(i: number, key: keyof SjRow, value: string) {
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, [key]: value } : r)));
  }

  function save() {
    const clean = rows
      .map((r) => ({
        customer: r.customer?.trim() || null,
        jenis_kendaraan: r.jenis_kendaraan?.trim() || null,
        order_nbr: (r.order_nbr ?? "").trim(),
        source_site: r.source_site?.trim() || null,
        description: r.description?.trim() || null,
      }))
      .filter((r) => r.order_nbr);
    if (!clean.length) {
      setErr("Belum ada baris dengan nomor surat jalan.");
      return;
    }
    start(async () => {
      try {
        const res = await saveSjRows(tanggal, clean);
        setMsg(`${res.count} baris tersimpan untuk tanggal ${tanggal}.`);
        setRows([]);
        pick(null);
        router.refresh();
        setTimeout(() => setMsg(null), 6000);
      } catch {
        setErr("Gagal menyimpan. Periksa kembali data (terutama nomor surat jalan).");
      }
    });
  }

  const COLS: { key: keyof SjRow; label: string; help?: string }[] = [
    { key: "customer", label: "Customer" },
    { key: "jenis_kendaraan", label: "Jenis Kendaraan" },
    { key: "order_nbr", label: "Order Nbr.", help: "Nomor surat jalan, mis. SC0126-012737." },
    { key: "source_site", label: "Source Site" },
    { key: "description", label: "Description" },
  ];

  return (
    <div className="card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
        <div>
          <div className="flex items-center text-sm font-bold text-slate-800">
            Unggah Screenshot Rekap Kirim (OCR otomatis)
            <Info text="Unggah gambar rekap kirim. Teks dibaca otomatis di browser (tesseract.js) lalu dikelompokkan ke kolom Customer / Jenis Kendaraan / Order Nbr. / Source Site / Description. Hasil dapat dikoreksi sebelum disimpan." />
          </div>
          <p className="text-[11px] text-slate-500">
            Proses OCR berjalan sepenuhnya di browser. Semakin jelas gambarnya, semakin akurat hasilnya.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-500">Tanggal rekap</label>
          <input
            type="date"
            className="inp w-auto py-1"
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-4 border-b border-slate-100 p-5 md:grid-cols-[240px_1fr]">
        <div className="space-y-2">
          <input
            type="file"
            accept="image/*"
            className="inp text-xs"
            onChange={(e) => pick(e.target.files?.[0] ?? null)}
          />
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="pratinjau rekap kirim" className="max-h-56 w-full rounded-lg border border-slate-200 object-contain" />
          ) : (
            <div className="flex h-28 items-center justify-center rounded-lg border border-dashed border-slate-300 text-[11px] text-slate-400">
              pratinjau gambar
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn btn-primary" onClick={runOcr} disabled={busy || !file}>
              {busy ? "Memproses…" : "Baca Otomatis (OCR)"}
            </button>
            {busy && (
              <span className="text-[11px] text-slate-500">
                {stage} {progress ? `· ${progress}%` : ""}
              </span>
            )}
            {rows.length > 0 && <span className="text-[11px] text-slate-500">{rows.length} baris terbaca</span>}
            {msg && <span className="text-[11px] font-medium text-green-600">{msg}</span>}
            {err && <span className="text-[11px] font-medium text-rose-600">{err}</span>}
          </div>
          {busy && (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full bg-blue-600 transition-all" style={{ width: `${progress}%` }} />
            </div>
          )}
          <p className="text-[11px] text-slate-500">
            OCR membutuhkan koneksi internet untuk mengunduh model bahasa (hanya sekali per sesi). Nomor surat jalan
            yang tidak terbaca dapat ditambahkan manual pada tabel di bawah.
          </p>
        </div>
      </div>

      {rows.length > 0 && (
        <div className="space-y-3 p-5">
          <div className="max-h-[50vh] overflow-auto rounded-lg border border-slate-200">
            <table className="tbl">
              <thead>
                <tr>
                  <th className="w-8">#</th>
                  {COLS.map((c) => (
                    <th key={c.key}>
                      {c.label}
                      {c.help && <Info text={c.help} />}
                    </th>
                  ))}
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((r, ri) => (
                  <tr key={ri}>
                    <td className="text-slate-400">{ri + 1}</td>
                    {COLS.map((c) => (
                      <td key={c.key} className="p-0.5">
                        <input
                          className="inp min-w-[110px] py-0.5 text-xs"
                          value={(r[c.key] as string) ?? ""}
                          onChange={(e) => setCell(ri, c.key, e.target.value)}
                        />
                      </td>
                    ))}
                    <td>
                      <button
                        className="btn btn-danger px-2 py-0.5"
                        onClick={() => setRows((prev) => prev.filter((_, i) => i !== ri))}
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn btn-ghost" onClick={() => setRows((prev) => [...prev, { ...EMPTY }])}>
              + Tambah baris
            </button>
            <button className="btn btn-primary" onClick={save} disabled={pending}>
              {pending ? "Menyimpan…" : `Simpan ${rows.length} baris`}
            </button>
            <button className="btn btn-ghost" onClick={() => setRows([])}>
              Bersihkan
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
