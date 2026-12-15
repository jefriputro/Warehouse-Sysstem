"use client";

import { useState, useTransition } from "react";
import { addProduct, addPalletCategory } from "@/app/master/actions";

export function ProductTools() {
  const [open, setOpen] = useState<"prod" | "cat" | null>(null);
  return (
    <div className="card">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
        <div>
          <h2 className="text-sm font-bold text-slate-800">Kelola Database Produk</h2>
          <p className="text-[11px] text-slate-500">
            Tambah produk ke daftar (sheet DB) atau tambah kategori in-palet baru.
          </p>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-ghost" onClick={() => setOpen(open === "prod" ? null : "prod")}>
            + Produk
          </button>
          <button className="btn btn-ghost" onClick={() => setOpen(open === "cat" ? null : "cat")}>
            + Kategori In-Palet
          </button>
        </div>
      </div>
      {open === "prod" && <AddProduct />}
      {open === "cat" && <AddCategory />}
    </div>
  );
}

function AddProduct() {
  const [f, setF] = useState({
    group_name: "",
    kelompok_produk: "",
    code: "",
    new_code: "",
    description: "",
    type_product: "LOKAL",
    storage: "DRY",
  });
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  function save() {
    if (!f.code) {
      setMsg("Code wajib diisi.");
      return;
    }
    start(async () => {
      try {
        await addProduct({
          group_name: f.group_name || null,
          kelompok_produk: f.kelompok_produk || null,
          code: f.code,
          new_code: f.new_code || null,
          description: f.description || null,
          type_product: f.type_product || null,
          storage: f.storage || null,
        });
        setMsg("Produk ditambahkan.");
        setF({ ...f, code: "", new_code: "", description: "" });
      } catch (e) {
        setMsg(e instanceof Error ? e.message : "Gagal menambah produk.");
      }
      setTimeout(() => setMsg(null), 4000);
    });
  }

  const t = (k: keyof typeof f, label: string) => (
    <label className="text-xs text-slate-500">
      {label}
      <input className="inp mt-1" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </label>
  );

  return (
    <div className="border-t border-slate-100 p-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {t("code", "Code (lama)")}
        {t("new_code", "New Code / Inventory ID")}
        {t("description", "Description")}
        {t("group_name", "C LOKAL")}
        {t("kelompok_produk", "Kelompok Produk")}
        {t("type_product", "Type Product")}
        {t("storage", "Storage")}
      </div>
      <div className="mt-4 flex items-center gap-3">
        <button className="btn btn-primary" onClick={save} disabled={pending}>
          {pending ? "Menyimpan…" : "Simpan Produk"}
        </button>
        {msg && <span className="text-xs font-medium text-green-600">{msg}</span>}
      </div>
    </div>
  );
}

function AddCategory() {
  const [f, setF] = useState({ code: "", name: "", description: "" });
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  function save() {
    if (!f.code || !f.name) {
      setMsg("Kode & nama wajib diisi.");
      return;
    }
    start(async () => {
      try {
        await addPalletCategory({ code: f.code, name: f.name, description: f.description || null });
        setMsg("Kategori ditambahkan.");
        setF({ code: "", name: "", description: "" });
      } catch (e) {
        setMsg(e instanceof Error ? e.message : "Gagal.");
      }
      setTimeout(() => setMsg(null), 4000);
    });
  }

  return (
    <div className="border-t border-slate-100 p-5">
      <p className="mb-3 text-[11px] text-slate-500">
        Kategori in-palet menjadi kolom baru di tabel produk (mis. lokasi gudang baru).
      </p>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <label className="text-xs text-slate-500">
          Kode Kategori
          <input className="inp mt-1" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} placeholder="mis. GMM" />
        </label>
        <label className="text-xs text-slate-500">
          Nama
          <input className="inp mt-1" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="mis. GMM in pallet" />
        </label>
        <label className="text-xs text-slate-500">
          Keterangan
          <input className="inp mt-1" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        </label>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <button className="btn btn-primary" onClick={save} disabled={pending}>
          {pending ? "Menyimpan…" : "Simpan Kategori"}
        </button>
        {msg && <span className="text-xs font-medium text-green-600">{msg}</span>}
      </div>
    </div>
  );
}
