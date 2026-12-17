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

/** Nilai Plan In hasil hitung otomatis dari tabel incoming (per lokasi & tanggal). */
export type PlanInMap = Record<
  string,
  {
    plan_in_skl: number | null;
    plan_in_lokal: number | null;
    plan_in_import: number | null;
    plan_in_lansir: number | null;
  }
>;

const PLAN_IN_FIELDS = ["plan_in_skl", "plan_in_lokal", "plan_in_import", "plan_in_lansir"] as const;

const NUM_FIELDS: Fields[] = [
  "floor", "empty_loc",
  "plan_in_skl", "plan_in_lokal", "plan_in_import", "plan_in_lansir",
  "plan_out_interbranch", "plan_out_lp", "plan_out_lansir",
  "pallet_kosong", "pallet_rusak", "note",
];

type Draft = Record<string, Record<string, string>>;

/** Lokasi yang belum dipakai untuk saat ini — disembunyikan default, bisa dibuka lewat tombol Show. */
const HIDDEN_LOCATIONS = new Set(["DRY_C"]);

function n(v: string): number | null {
  if (v === "" || v === undefined) return null;
  const x = Number(v);
  return Number.isFinite(x) ? x : null;
}

function initDraft(rows: WhuFormRow[], planIn: PlanInMap): Draft {
  const d: Draft = {};
  for (const r of rows) {
    const cell: Record<string, string> = {};
    for (const f of NUM_FIELDS) {
      cell[f] = r[f] === null || r[f] === undefined ? "" : String(r[f]);
    }
    // Plan In diisi otomatis dari data incoming bila tersedia untuk tanggal ini.
    const auto = planIn[r.location_code];
    if (auto) {
      for (const f of PLAN_IN_FIELDS) {
        const v = auto[f];
        if (v !== null && v !== undefined) cell[f] = String(v);
      }
    }
    d[r.location_code] = cell;
  }
  return d;
}

/**
 * In Loc dihitung otomatis mengikuti rumus Excel: In Loc = Acuan − Empty.
 * Acuan memakai acuan In Loc bila lokasi memilikinya (_INLOC), jika tidak kapasitas PP.
 * Bila Empty belum diisi, nilai In Loc yang sudah tersimpan dipertahankan.
 */
function deriveInLoc(r: WhuFormRow, raw: Record<string, string>): number | null {
  const empty = n(raw.empty_loc ?? "");
  if (empty === null) return r.in_loc;
  const base = r.inloc_acuan ?? r.capacity_value;
  if (base === null) return r.in_loc;
  return base - empty;
}

export function WhuDailyForm({ date, rows, planIn }: { date: string; rows: WhuFormRow[]; planIn: PlanInMap }) {
  const [draft, setDraft] = useState<Draft>(() => initDraft(rows, planIn));
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [showHidden, setShowHidden] = useState(false);

  function set(loc: string, f: string, val: string) {
    setDraft((d) => ({ ...d, [loc]: { ...d[loc], [f]: val } }));
  }

  const computed = rows.map((r) => {
    const raw = draft[r.location_code] ?? {};
    const inLoc = deriveInLoc(r, raw);
    const floor = n(raw.floor ?? "");
    const total = (inLoc ?? 0) + (floor ?? 0);
    const pct = r.capacity_value && r.capacity_value > 0 ? total / r.capacity_value : null;
    return { r, inLoc, total, pct };
  });

  const hiddenCount = computed.reduce((a, { r }) => a + (HIDDEN_LOCATIONS.has(r.location_code) ? 1 : 0), 0);
  const visible = showHidden ? computed : computed.filter(({ r }) => !HIDDEN_LOCATIONS.has(r.location_code));

  function save() {
    const payload: WhuRowInput[] = rows.map((r) => {
      const raw = draft[r.location_code] ?? {};
      return {
        location_code: r.location_code,
        warehouse_id: r.warehouse_id,
        in_loc: deriveInLoc(r, raw),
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

  /** Nilai Plan In hasil autofill dari data Incoming (acuan tetap, selalu ditampilkan). */
  const planAuto = (loc: string, f: (typeof PLAN_IN_FIELDS)[number]) => planIn[loc]?.[f] ?? 0;

  /** Sel Plan In: angka autofill (tebal, read-only) + input yang tetap bisa diedit. */
  const planInCell = (loc: string, f: (typeof PLAN_IN_FIELDS)[number]) => (
    <td className="text-right grp-planin">
      <div className="flex flex-col items-end gap-0.5">
        <span className="text-[11px] font-bold text-emerald-700" title="Nilai autofill dari data Incoming">
          {fmtInt(planAuto(loc, f))}
        </span>
        {inp(loc, f)}
      </div>
    </td>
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
          {hiddenCount > 0 && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setShowHidden((v) => !v)}
              title={showHidden ? "Sembunyikan lokasi yang belum terpakai" : "Tampilkan lokasi yang belum terpakai"}
            >
              {showHidden ? "Hide" : `Show (${hiddenCount})`}
            </button>
          )}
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
              <th rowSpan={2} className="text-right">
                In Loc
                <Info text="Dihitung otomatis dari Acuan − Empty. Bukan input harian." />
              </th>
              <th colSpan={4} className="text-center bg-blue-600 text-white">
                Kapasitas
              </th>
              <th colSpan={4} className="text-center bg-emerald-600 text-white">
                Plan In (palet)
                <Info text="Terisi otomatis dari data Incoming untuk tanggal ini. SKL/Lokal/Import/Lansir dipetakan ke gudang: CT→Dry/Frozen/AC, SC→SB3, PL→Platinum. Bila ada angka di belakang koma dihitung 1 (pembulatan ke atas) hanya untuk tanggal tsb. Masih bisa diedit manual." />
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
              <th className="text-right grp-inloc">Floor</th>
              <th className="text-right grp-inloc">Empty</th>
              <th className="text-right grp-inloc">Total</th>
              <th className="text-right grp-inloc">%</th>
              <th className="text-right grp-planin">SKL</th>
              <th className="text-right grp-planin">Lokal</th>
              <th className="text-right grp-planin">Import</th>
              <th className="text-right grp-planin">Lansir</th>
              <th className="text-right grp-planout">Interbranch</th>
              <th className="text-center grp-planout">LP</th>
              <th className="text-right grp-planout">Lansir</th>
              <th className="text-right grp-palet">Kosong</th>
              <th className="text-right grp-palet">Rusak</th>
            </tr>
          </thead>
          <tbody>
            {visible.map(({ r, inLoc, total, pct }) => (
              <tr key={r.location_code}>
                <td>{r.warehouse_name}</td>
                <td className="font-mono text-xs">{r.location_code}</td>
                <td className="text-right text-slate-500">
                  {r.capacity_value === null ? "-" : fmtInt(r.capacity_value)}
                </td>
                <td className="text-right font-semibold">{inLoc === null ? "-" : fmtInt(inLoc)}</td>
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
                {planInCell(r.location_code, "plan_in_skl")}
                {planInCell(r.location_code, "plan_in_lokal")}
                {planInCell(r.location_code, "plan_in_import")}
                {planInCell(r.location_code, "plan_in_lansir")}
                <td className="text-right grp-planout">{inp(r.location_code, "plan_out_interbranch")}</td>
                <td className="text-center grp-planout">{inp(r.location_code, "plan_out_lp")}</td>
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
