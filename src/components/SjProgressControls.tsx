"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteSjRow, setSjTerbitByKendaraan } from "@/app/sj-progress/actions";
import { Info } from "@/components/Tooltip";

/** Checklist "surat jalan sudah diterbitkan" untuk satu jenis kendaraan. */
export function SjTerbitToggle({
  tanggal,
  kendaraan,
  checked,
}: {
  tanggal: string;
  kendaraan: string | null;
  checked: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <label className="inline-flex cursor-pointer items-center gap-1.5">
      <input
        type="checkbox"
        className="h-4 w-4 accent-blue-600"
        checked={checked}
        disabled={pending}
        onChange={(e) => {
          const v = e.target.checked;
          start(async () => {
            await setSjTerbitByKendaraan(tanggal, kendaraan, v);
            router.refresh();
          });
        }}
      />
      <span className={`text-[11px] font-semibold ${checked ? "text-green-600" : "text-slate-500"}`}>
        {pending ? "…" : checked ? "Sudah terbit" : "Belum terbit"}
      </span>
      <Info text="Centang bila surat jalan untuk jenis kendaraan ini sudah diterbitkan. Status berlaku untuk seluruh order pada jenis kendaraan ini." />
    </label>
  );
}

/** Tombol hapus satu baris rekap (beserta file yang menempel). */
export function SjDeleteRow({ id }: { id: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      className="btn btn-danger px-2 py-0.5"
      disabled={pending}
      title="Hapus baris ini"
      onClick={() => {
        if (!confirm("Hapus baris ini beserta file yang menempel?")) return;
        start(async () => {
          await deleteSjRow(id);
          router.refresh();
        });
      }}
    >
      ×
    </button>
  );
}
