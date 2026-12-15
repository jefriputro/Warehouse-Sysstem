"use client";

import { useState, useTransition } from "react";
import { setProductCapacity } from "@/app/master/actions";
import { Info } from "@/components/Tooltip";

export type GridProduct = {
  id: number;
  group_name: string | null;
  kelompok_produk: string | null;
  code: string;
  new_code: string | null;
  description: string | null;
  type_product: string | null;
  storage: string | null;
  caps: Record<number, number | null>;
};

export type GridCategory = { id: number; code: string; name: string; description: string | null };

export function ProductGrid({
  products,
  categories,
  help,
}: {
  products: GridProduct[];
  categories: GridCategory[];
  help: Record<string, string>;
}) {
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [, start] = useTransition();
  const [saved, setSaved] = useState<string | null>(null);

  function save(pid: number, cid: number) {
    const key = `${pid}:${cid}`;
    const raw = edits[key];
    if (raw === undefined) return;
    const val = raw.trim() === "" ? null : Number(raw);
    start(async () => {
      await setProductCapacity(pid, cid, val === null || Number.isNaN(val) ? null : val);
      setSaved(`${key}`);
      setTimeout(() => setSaved(null), 2000);
    });
  }

  return (
    <div className="overflow-auto max-h-[70vh]">
      <table className="tbl">
        <thead>
          <tr>
            <th>Code <Info text={help["Code"] ?? ""} /></th>
            <th>New Code <Info text={help["New Code"] ?? ""} /></th>
            <th>Description <Info text={help["Description"] ?? ""} /></th>
            <th>Type Product <Info text={help["Type Product"] ?? ""} /></th>
            <th>Storage <Info text={help["Storage"] ?? ""} /></th>
            <th>Kelompok <Info text={help["Kelompok Produk"] ?? ""} /></th>
            <th>C Lokal <Info text={help["C LOKAL"] ?? ""} /></th>
            {categories.map((c) => (
              <th key={c.id} className="text-right bg-slate-50">
                {c.name}
                <Info text={c.description ?? `Item per palet untuk ${c.name}.`} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id}>
              <td className="font-mono text-xs">{p.code}</td>
              <td className="font-mono text-xs">{p.new_code}</td>
              <td className="max-w-[280px] truncate" title={p.description ?? ""}>{p.description}</td>
              <td>{p.type_product}</td>
              <td>{p.storage}</td>
              <td>{p.kelompok_produk}</td>
              <td>{p.group_name}</td>
              {categories.map((c) => {
                const key = `${p.id}:${c.id}`;
                const cur = p.caps[c.id];
                return (
                  <td key={c.id} className="text-right">
                    <input
                      inputMode="decimal"
                      className={`inp text-right ${saved === key ? "ring-2 ring-green-400" : ""}`}
                      style={{ width: 62, padding: "0.15rem 0.3rem" }}
                      value={edits[key] ?? (cur === null || cur === undefined ? "" : String(cur))}
                      onChange={(e) => setEdits((d) => ({ ...d, [key]: e.target.value }))}
                      onBlur={() => save(p.id, c.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                      }}
                    />
                  </td>
                );
              })}
            </tr>
          ))}
          {!products.length && (
            <tr>
              <td colSpan={7 + categories.length} className="p-4 text-center text-slate-400">
                Tidak ada produk yang cocok.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
