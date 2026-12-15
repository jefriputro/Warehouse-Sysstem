"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteSjFile } from "@/app/sj-progress/actions";
import { Info } from "@/components/Tooltip";

export type SjFileMeta = {
  id: number;
  jenis_file: string;
  file_name: string;
  size_bytes: string | null;
};

type SlotProps = {
  progressId: number;
  jenis: "pdf" | "excel" | "foto" | "lainnya";
  title: string;
  accept: string;
  multiple?: boolean;
  minCount?: number;
  help: string;
  files: SjFileMeta[];
};

function fmtSize(v: string | null): string {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return "-";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

function Slot({ progressId, jenis, title, accept, multiple, minCount, help, files }: SlotProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const kurang = minCount ? Math.max(0, minCount - files.length) : 0;

  async function upload(list: FileList | null) {
    if (!list || !list.length) return;
    setBusy(true);
    setErr(null);
    try {
      const fd = new FormData();
      fd.append("progress_id", String(progressId));
      fd.append("jenis_file", jenis);
      for (const f of Array.from(list)) fd.append("files", f);
      const res = await fetch("/api/sj-files", { method: "POST", body: fd });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || "Gagal mengunggah");
      if (inputRef.current) inputRef.current.value = "";
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal mengunggah");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 p-3">
      <div className="mb-2 flex items-center text-xs font-bold text-slate-700">
        {title}
        <Info text={help} />
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={accept || undefined}
        multiple={multiple}
        className="inp text-[11px]"
        onChange={(e) => upload(e.target.files)}
        disabled={busy}
      />
      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
        {busy && <span className="text-slate-500">mengunggah…</span>}
        {err && <span className="text-rose-600">{err}</span>}
        {minCount ? (
          kurang > 0 ? (
            <span className="text-amber-600">
              Kurang {kurang} file lagi (min. {minCount})
            </span>
          ) : (
            <span className="text-green-600">Terpenuhi ({files.length} file)</span>
          )
        ) : null}
      </div>
      {files.length > 0 && (
        <ul className="mt-2 space-y-1">
          {files.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-2 rounded bg-slate-50 px-2 py-1">
              <a
                href={`/api/sj-files/${f.id}`}
                target="_blank"
                rel="noreferrer"
                className="truncate text-[11px] text-blue-600 hover:underline"
                title={f.file_name}
              >
                {f.file_name}
              </a>
              <span className="flex shrink-0 items-center gap-1.5">
                <span className="text-[10px] text-slate-400">{fmtSize(f.size_bytes)}</span>
                <button
                  className="btn btn-danger px-1.5 py-0 text-[10px]"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      await deleteSjFile(f.id);
                      router.refresh();
                    })
                  }
                >
                  ×
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Kelengkapan surat jalan per jenis kendaraan: PDF, Excel, min. 3 foto, + file lain. */
export function SjKendaraanCard({
  progressId,
  jenis,
  customer,
  orderCount,
  files,
}: {
  progressId: number;
  jenis: string;
  customer: string | null;
  orderCount: number;
  files: SjFileMeta[];
}) {
  const by = (j: string) => files.filter((f) => f.jenis_file === j);
  return (
    <div className="card p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-sm font-bold text-slate-800">{jenis}</span>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
          {customer ?? "-"}
        </span>
        <span className="text-[11px] text-slate-500">{orderCount} order</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Slot
          progressId={progressId}
          jenis="pdf"
          title="Scanner Surat Jalan (PDF)"
          accept="application/pdf,.pdf"
          help="Unggah hasil scan surat jalan dalam format PDF."
          files={by("pdf")}
        />
        <Slot
          progressId={progressId}
          jenis="excel"
          title="File Excel Surat Jalan"
          accept=".xls,.xlsx,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          help="Unggah file Excel surat jalan (xls/xlsx/csv) untuk kendaraan ini."
          files={by("excel")}
        />
        <Slot
          progressId={progressId}
          jenis="foto"
          title="Foto Kendaraan (min. 3)"
          accept="image/*"
          multiple
          minCount={3}
          help="Unggah minimal 3 foto untuk kendaraan ini (bisa sekaligus banyak file)."
          files={by("foto")}
        />
        <Slot
          progressId={progressId}
          jenis="lainnya"
          title="File Lain (opsional)"
          accept=""
          multiple
          help="Unggah file tambahan lain yang diperlukan (dokumen pendukung, dsb.)."
          files={by("lainnya")}
        />
      </div>
    </div>
  );
}
