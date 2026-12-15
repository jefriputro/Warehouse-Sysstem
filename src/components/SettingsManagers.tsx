"use client";

import { useState, useTransition } from "react";
import { addWarehouse, setWarehouseActive } from "@/app/settings/actions";
import { addPalletCategory } from "@/app/master/actions";
import type { Warehouse, PalletCategory } from "@/lib/queries";

const KINDS = ["both", "whu", "itemsummary"];

export function WarehouseManager({ warehouses }: { warehouses: Warehouse[] }) {
  const [f, setF] = useState({ code: "", name: "", grp: "", kind: "itemsummary" });
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  function save() {
    if (!f.code || !f.name) {
      setMsg("Kode & nama wajib diisi.");
      return;
    }
    start(async () => {
      try {
        await addWarehouse({ code: f.code, name: f.name, grp: f.grp || null, kind: f.kind });
        setMsg("Gudang disimpan.");
        setF({ code: "", name: "", grp: "", kind: "itemsummary" });
      } catch (e) {
        setMsg(e instanceof Error ? e.message : "Gagal.");
      }
      setTimeout(() => setMsg(null), 4000);
    });
  }

  return (
    <div className="card overflow-hidden">
      <div className="border-b border-slate-100 px-5 py-3">
        <h2 className="text-sm font-bold text-slate-800">Kelola Gudang</h2>
        <p className="text-[11px] text-slate-500">
          Tambah gudang baru agar Item Summary &amp; WHU dapat terus diperbarui (jangka panjang).
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 border-b border-slate-100 p-5 md:grid-cols-5">
        <label className="text-xs text-slate-500">
          Kode
          <input className="inp mt-1" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} />
        </label>
        <label className="text-xs text-slate-500">
          Nama Gudang
          <input className="inp mt-1" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </label>
        <label className="text-xs text-slate-500">
          Kelompok
          <input className="inp mt-1" value={f.grp} onChange={(e) => setF({ ...f, grp: e.target.value })} placeholder="Dry/Frozen/…" />
        </label>
        <label className="text-xs text-slate-500">
          Jenis
          <select className="inp mt-1" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
            {KINDS.map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
          </select>
        </label>
        <div className="flex items-end gap-2">
          <button className="btn btn-primary" onClick={save} disabled={pending}>
            {pending ? "Menyimpan…" : "Tambah Gudang"}
          </button>
        </div>
        {msg && <span className="text-xs font-medium text-green-600 md:col-span-5">{msg}</span>}
      </div>
      <div className="overflow-x-auto">
        <table className="tbl">
          <thead>
            <tr>
              <th>Kode</th>
              <th>Nama</th>
              <th>Kelompok</th>
              <th>Jenis</th>
              <th className="text-right">Status</th>
          </tr>
        </thead>
        <tbody>
          {warehouses.map((w) => (
            <tr key={w.id}>
              <td className="font-mono text-xs">{w.code}</td>
              <td>{w.name}</td>
              <td>{w.grp}</td>
              <td>{w.kind}</td>
              <td className="text-right">
                <button
                  className="btn btn-ghost"
                  onClick={() => start(async () => { await setWarehouseActive(w.id, false); })}
                >
                  Nonaktifkan
                </button>
              </td>
            </tr>
          ))}
        </tbody>
        </table>
      </div>
    </div>
  );
}

export function PalletCategoryManager({ categories }: { categories: PalletCategory[] }) {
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
    <div className="card overflow-hidden">
      <div className="border-b border-slate-100 px-5 py-3">
        <h2 className="text-sm font-bold text-slate-800">Kategori In-Palet</h2>
        <p className="text-[11px] text-slate-500">
          Menambah kategori baru akan menambah kolom baru pada tabel Product Master.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 border-b border-slate-100 p-5 md:grid-cols-4">
        <label className="text-xs text-slate-500">
          Kode
          <input className="inp mt-1" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} />
        </label>
        <label className="text-xs text-slate-500">
          Nama
          <input className="inp mt-1" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </label>
        <label className="text-xs text-slate-500 md:col-span-2">
          Keterangan
          <input className="inp mt-1" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        </label>
        <div className="flex items-center gap-2">
          <button className="btn btn-primary" onClick={save} disabled={pending}>
            {pending ? "Menyimpan…" : "Tambah Kategori"}
          </button>
          {msg && <span className="text-xs font-medium text-green-600">{msg}</span>}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="tbl">
          <thead>
            <tr>
              <th>Kode</th>
              <th>Nama</th>
              <th>Keterangan</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((c) => (
              <tr key={c.id}>
                <td className="font-mono text-xs">{c.code}</td>
                <td>{c.name}</td>
                <td>{c.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
