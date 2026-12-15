"use client";

import { useState } from "react";

/** Tombol export seluruh data + grafik ke berkas Excel. */
export function ExportExcelButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const res = await fetch("/api/export", { cache: "no-store" });
      if (!res.ok) throw new Error(`Gagal mengunduh (HTTP ${res.status}).`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const m = /filename="?([^";]+)"?/.exec(res.headers.get("Content-Disposition") ?? "");
      const a = document.createElement("a");
      a.href = url;
      a.download = m?.[1] ?? "WHU-Export.xlsx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setDone("Berkas Excel berhasil diunduh.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengekspor data.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <button type="button" onClick={run} disabled={busy} className="btn btn-primary disabled:cursor-not-allowed disabled:opacity-60">
        {busy ? "Menyusun berkas Excel…" : "Export ke Excel"}
      </button>
      {busy && (
        <p className="text-[11px] text-slate-500">
          Mengumpulkan seluruh data dari semua menu dan menyisipkan grafik. Proses ini dapat memerlukan beberapa detik.
        </p>
      )}
      {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
      {done && <p className="text-xs font-medium text-emerald-600">{done}</p>}
    </div>
  );
}
