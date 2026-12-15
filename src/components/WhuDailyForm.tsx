"use client";

import { useState, useTransition } from "react";
import { saveWhuDaily, type WhuRowInput } from "@/app/whu/actions";
import { fmtInt, fmtPct } from "@/lib/format";
import { Info } from "@/components/Tooltip";

export type WhuFormRow = {
  location_code: string;
  warehouse_id: number;
  warehouse_name: string;
  capacity_value: number | null;
  inloc_acuan: number | null;
  in_loc: number | null;
  floor: number | null;
  empty_loc: number | null;
  plan_in_skl: number | null;
  plan_in_lokal: number | null;
  plan_in_import: number | null;
  plan_in_lansir: number | null;
  plan_out_interbranch: number | null;
  plan_out_lp: number | null;
  plan_out_lansir: number | null;
  pallet_kosong: number | null;
  pallet_rusak: number | null;
  note: string | null;
};

type Fields = keyof Omit<WhuFormRow, "location_code" | "warehouse_id" | "warehouse_name" | "capacity_value" | "inloc_acuan">;

const NUM_FIELDS: Fields[] = [
  "in_loc", "floor", "empty_loc",
  "plan_in_skl", "plan_in_lokal", "plan_in_import", "plan_in_lansir",
  "plan_out_interbranch", "plan_out_lp", "plan_out_lansir",
  "pallet_kosong", "pallet_rusak", "note",
];

type Draft = Record<string, Record<string, string>>;

function n(v: string): number | null {
  if (v === "" || v === undefined) return null;
  const x = Number(v);
  return Number.isFinite(x) ? x : null;
}

function initDraft(rows: WhuFormRow[]): Draft {
  const d: Draft = {};
  for (const r of rows) {
    const cell: Record<string, string> = {};
    for (const f of NUM_FIELDS) {
      if (f === "in_loc" && r.inloc_acuan !== null) {
        // mode pengurang: input = acuan - in_loc
        cell.in_loc = r.in_loc === null ? "" : String(r.inloc_acuan - r.in_loc);
      } else {
        cell[f] = r[f] === null || r[f] === undefined ? "" : String(r[f]);
      }
    }
    d[r.location_code] = cell;
  }
  return d;
}

/** Nilai In Loc final (mode pengurang bila ada acuan In Loc). */
function resolveInLoc(r: WhuFormRow, raw: string): number | null {
  const v = n(raw);
  if (r.inloc_acuan === null) return v;
  if (v === null) return null;
  return r.inloc_acuan - v;
}

export function WhuDailyForm({ date, rows }: { date: string; rows: WhuFormRow[] }) {
  const [draft, setDraft] = useState<Draft>(() => initDraft(rows));
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  function set(loc: string, f: string, val: string) {
    setDraft((d) => ({ ...d, [loc]: { ...d[loc], [f]: val } }));
  }

  const computed = rows.map((r) => {
    const raw = draft[r.location_code] ?? {};
    const inLoc = resolveInLoc(r, raw.in_loc ?? "");
    const floor = n(raw.floor ?? "");
    const total = (inLoc ?? 0) + (floor ?? 0);
    const pct = r.capacity_value && r.capacity_value > 0 ? total / r.capacity_value : null;
    return { r, inLoc, total, pct };
  });

  function save() {
    const payload: WhuRowInput[] = rows.map((r) => {
      const raw = draft[r.location_code] ?? {};
      return {
        location_code: r.location_code,
        warehouse_id: r.warehouse_id,
        in_loc: resolveInLoc(r, raw.in_loc ?? ""),
        floor: n(raw.floor ?? ""),
        empty_loc: n(raw.empty_loc ?? ""),
        plan_in_skl: n(raw.plan_in_skl ?? ""),
        plan_in_lokal: n(raw.plan_in_lokal ?? ""),
        plan_in_import: n(raw.plan_in_import ?? ""),
        plan_in_lansir: n(raw.plan_in_lansir ?? ""),
        plan_out_interbranch: n(raw.plan_out_interbranch ?? ""),
        plan_out_lp: n(raw.plan_out_lp ?? ""),
        plan_out_lansir: n(raw.plan_out_lansir ?? ""),
        pallet_kosong: n(raw.pallet_kosong ?? ""),
        pallet_rusak: n(raw.pallet_rusak ?? ""),
        note: raw.note || null,
      };
    });
    start(async () => {
      const res = await saveWhuDaily(date, payload);
      setMsg(`Tersimpan ${res.count} lokasi untuk ${date}.`);
      setTimeout(() => setMsg(null), 4000);
    });
  }

  const inp = (loc: string, f: string, w = 64) => (
    <input
      inputMode="decimal"
      value={draft[loc]?.[f] ?? ""}
      onChange={(e) => set(loc, f, e.target.value)}
      className="inp text-right"
      style={{ width: w, padding: "0.2rem 0.35rem" }}
    />
  );

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
        <div>
          <h2 className="text-sm font-bold text-slate-800">
            Daily Input WHU · <span className="text-blue-600">{date}</span>
          </h2>
          <p className="text-[11px] text-slate-500">
            Isi angka aktual per lokasi. Total &amp; % dihitung otomatis dari acuan kapasitas.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {msg && <span className="text-xs font-medium text-green-600">{msg}</span>}
          <button className="btn btn-primary" onClick={save} disabled={pending}>
            {pending ? "Menyimpan…" : "Simpan"}
          </button>
        </div>
      </div>

      <div className="overflow-auto max-h-[70vh]">
        <table className="tbl">
          <thead>
            <tr>
              <th rowSpan={2}>Gudang</th>
              <th rowSpan={2}>Lokasi</th>
              <th rowSpan={2} className="text-right">
                Acuan PP
                <Info text="Angka acuan kapasitas (pallet). Ubah di panel Angka Acuan." />
              </th>
              <th colSpan={5} className="text-center bg-blue-600 text-white">
                In Loc &amp; Kapasitas
              </th>
              <th colSpan={4} className="text-center bg-emerald-600 text-white">
                Plan In (palet)
              </th>
              <th colSpan={3} className="text-center bg-amber-500 text-white">
                Plan Out (palet)
              </th>
              <th colSpan={2} className="text-center bg-violet-600 text-white">
                Palet
              </th>
              <th rowSpan={2}>Note</th>
            </tr>
            <tr>
              <th className="text-right grp-inloc">In Loc</th>
              <th className="text-right grp-inloc">Floor</th>
              <th className="text-right grp-inloc">Empty</th>
              <th className="text-right grp-inloc">Total</th>
              <th className="text-right grp-inloc">%</th>
              <th className="text-right grp-planin">SKL</th>
              <th className="text-right grp-planin">Lokal</th>
              <th className="text-right grp-planin">Import</th>
              <th className="text-right grp-planin">Lansir</th>
              <th className="text-right grp-planout">Interbr.</th>
              <th className="text-right grp-planout">LP</th>
              <th className="text-right grp-planout">Lansir</th>
              <th className="text-right grp-palet">Kosong</th>
              <th className="text-right grp-palet">Rusak</th>
            </tr>
          </thead>
          <tbody>
            {computed.map(({ r, inLoc, total, pct }) => (
              <tr key={r.location_code}>
                <td>{r.warehouse_name}</td>
                <td className="font-mono text-xs">
                  {r.location_code}
                  {r.inloc_acuan !== null && (
                    <Info
                      text={`Mode pengurang: masukkan angka, In Loc = ${r.inloc_acuan} − input.`}
                    />
                  )}
                </td>
                <td className="text-right text-slate-500">
                  {r.capacity_value === null ? "-" : fmtInt(r.capacity_value)}
                </td>
                <td className="text-right grp-inloc">{inp(r.location_code, "in_loc")}</td>
                <td className="text-right grp-inloc">{inp(r.location_code, "floor")}</td>
                <td className="text-right grp-inloc">{inp(r.location_code, "empty_loc")}</td>
                <td className="text-right font-semibold grp-inloc">{inLoc === null && !total ? "-" : fmtInt(total)}</td>
                <td className="text-right grp-inloc">
                  {pct === null ? (
                    <span className="cell-off">-</span>
                  ) : (
                    <span className={`rounded px-1.5 py-0.5 ${pct < 0.9 ? "cell-ok" : pct <= 0.99 ? "cell-warn" : "cell-danger"}`}>
                      {fmtPct(pct)}
                    </span>
                  )}
                </td>
                <td className="text-right grp-planin">{inp(r.location_code, "plan_in_skl")}</td>
                <td className="text-right grp-planin">{inp(r.location_code, "plan_in_lokal")}</td>
                <td className="text-right grp-planin">{inp(r.location_code, "plan_in_import")}</td>
                <td className="text-right grp-planin">{inp(r.location_code, "plan_in_lansir")}</td>
                <td className="text-right grp-planout">{inp(r.location_code, "plan_out_interbranch")}</td>
                <td className="text-right grp-planout">{inp(r.location_code, "plan_out_lp")}</td>
                <td className="text-right grp-planout">{inp(r.location_code, "plan_out_lansir")}</td>
                <td className="text-right grp-palet">{inp(r.location_code, "pallet_kosong")}</td>
                <td className="text-right grp-palet">{inp(r.location_code, "pallet_rusak")}</td>
                <td>
                  <input
                    value={draft[r.location_code]?.note ?? ""}
                    onChange={(e) => set(r.location_code, "note", e.target.value)}
                    className="inp"
                    style={{ width: 140, padding: "0.2rem 0.35rem" }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
