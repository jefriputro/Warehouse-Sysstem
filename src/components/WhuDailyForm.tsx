"use client";

import { useState, useTransition } from "react";
import { saveWhuDaily, type WhuRowInput } from "@/app/whu/actions";
import { fmtInt } from "@/lib/format";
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

/** Nilai Plan Out Interbranch hasil hitung otomatis dari tabel outgoing (per lokasi & tanggal).
 *  Hanya lokasi yang terpetakan yang punya nilai; lokasi lain tidak ditampilkan autofill. */
export type PlanOutMap = Record<string, number | undefined>;

const NUM_FIELDS: Fields[] = [
  "floor", "empty_loc",
  "plan_in_skl", "plan_in_lokal", "plan_in_import", "plan_in_lansir",
  "plan_out_interbranch", "plan_out_lp", "plan_out_lansir",
  "pallet_kosong", "pallet_rusak", "note",
];

type Draft = Record<string, Record<string, string>>;

/** Lokasi yang belum dipakai untuk saat ini — disembunyikan default, bisa dibuka lewat tombol Show. */
const HIDDEN_LOCATIONS = new Set(["DRY_C"]);

/** Lokasi yang tidak memakai input Unused pallet & Damage Pallet
 *  (selain gudang Frozen & AC yang ditangani lewat nama gudang). */
const NO_PALET_LOCS = new Set(["F12", "F15", "E43"]);

function n(v: string): number | null {
  if (v === "" || v === undefined) return null;
  const x = Number(v.replace(",", "."));
  return Number.isFinite(x) ? x : null;
}

/** Saring input agar hanya berisi angka dan satu pemisah desimal.
 *  Menghapus abjad/simbol lain — berlaku untuk keyboard PC, Android, dan iOS
 *  (termasuk saat menempel/paste). */
function onlyNum(v: string): string {
  const cleaned = v.replace(/[^0-9.,]/g, "");
  const i = cleaned.search(/[.,]/);
  return i === -1 ? cleaned : cleaned.slice(0, i + 1) + cleaned.slice(i + 1).replace(/[.,]/g, "");
}

function initDraft(rows: WhuFormRow[], planIn: PlanInMap, planOut: PlanOutMap): Draft {
  const d: Draft = {};
  for (const r of rows) {
    const cell: Record<string, string> = {};
    for (const f of NUM_FIELDS) {
      cell[f] = r[f] === null || r[f] === undefined ? "" : String(r[f]);
    }
    // Plan In diisi otomatis dari data incoming bila tersedia untuk tanggal ini.
    // Kecuali Lansir — kolom itu diisi manual (hanya dipakai Gudang Frozen CS1).
    const auto = planIn[r.location_code];
    if (auto) {
      for (const f of PLAN_IN_FIELDS) {
        if (f === "plan_in_lansir") continue;
        const v = auto[f];
        if (v !== null && v !== undefined) cell[f] = String(v);
      }
    }
    // Plan Out Interbranch diisi otomatis dari data outgoing bila tersedia.
    const autoOut = planOut[r.location_code];
    if (autoOut !== undefined) cell["plan_out_interbranch"] = String(autoOut);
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

export function WhuDailyForm({
  date,
  rows,
  planIn,
  planOut,
}: {
  date: string;
  rows: WhuFormRow[];
  planIn: PlanInMap;
  planOut: PlanOutMap;
}) {
  const [draft, setDraft] = useState<Draft>(() => initDraft(rows, planIn, planOut));
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [showHidden, setShowHidden] = useState(false);

  function set(loc: string, f: string, val: string) {
    setDraft((d) => ({ ...d, [loc]: { ...d[loc], [f]: val } }));
  }

  const computed = rows.map((r) => {
    const raw = draft[r.location_code] ?? {};
    const inLoc = deriveInLoc(r, raw);
    return { r, inLoc };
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
      type="text"
      inputMode="decimal"
      pattern="[0-9]*[.,]?[0-9]*"
      autoComplete="off"
      value={draft[loc]?.[f] ?? ""}
      onChange={(e) => set(loc, f, onlyNum(e.target.value))}
      className="inp text-right"
      style={{ width: w, padding: "0.2rem 0.35rem" }}
    />
  );

  /** Nilai Plan In hasil autofill dari data Incoming (acuan tetap, selalu ditampilkan). */
  const planAuto = (loc: string, f: (typeof PLAN_IN_FIELDS)[number]) => planIn[loc]?.[f] ?? 0;

  /** Sel Plan In: angka autofill (tebal, read-only) + input yang tetap bisa diedit.
   *  Khusus kolom Lansir: hanya Gudang Frozen CS1 dan diisi manual (tanpa autofill);
   *  gudang lain ditandai "–". */
  const planInCell = (loc: string, f: (typeof PLAN_IN_FIELDS)[number]) => {
    if (f === "plan_in_lansir") {
      if (loc !== "CS1") return <td className="text-center grp-planin text-slate-300">–</td>;
      return <td className="text-right grp-planin">{inp(loc, "plan_in_lansir")}</td>;
    }
    return (
      <td className="text-right grp-planin auto-col">
        <div className="flex flex-col items-end gap-0.5">
          <span className="text-[11px] font-bold text-emerald-700" title="Nilai autofill dari data Incoming">
            {fmtInt(planAuto(loc, f))}
          </span>
          {inp(loc, f)}
        </div>
      </td>
    );
  };

  /**
   * Sel Interbranch: hanya lokasi yang punya pemetaan Outgoing (DRY_AB, COKLAT,
   * CS1, F11, E42) yang menampilkan angka autofill + inputnya. Lokasi lain tidak
   * punya Plan Out Interbranch sehingga kolom inputnya tidak ditampilkan.
   */
  const interbranchCell = (loc: string) => {
    const auto = planOut[loc];
    if (auto === undefined) {
      return <td className="text-center grp-planout auto-col text-slate-300">–</td>;
    }
    return (
      <td className="text-right grp-planout auto-col">
        <div className="flex flex-col items-end gap-0.5">
          <span className="text-[11px] font-bold text-amber-800" title="Nilai autofill dari data Outgoing (Interbranch)">
            {fmtInt(auto)}
          </span>
          {inp(loc, "plan_out_interbranch")}
        </div>
      </td>
    );
  };

  /** Sel Luar Pulau (LP): acuan sama seperti Interbranch — hanya lokasi mapping
   *  yang menampilkan input, lokasi lain tidak dipakai sehingga ditandai "–". */
  const lpCell = (loc: string) => {
    if (planOut[loc] === undefined) {
      return <td className="text-center grp-planout text-slate-300">–</td>;
    }
    return <td className="text-center grp-planout">{inp(loc, "plan_out_lp")}</td>;
  };

  /** Sel Lansir (Plan Out): hanya Gudang Frozen CS1 yang memakai Lansir;
   *  gudang lain tidak diinput sehingga ditandai "–". */
  const lansirCell = (loc: string) => {
    if (loc !== "CS1") {
      return <td className="text-center grp-planout text-slate-300">–</td>;
    }
    return <td className="text-right grp-planout">{inp(loc, "plan_out_lansir")}</td>;
  };

  /** Gudang Frozen (CS1/CS2/CS3), Gudang AC (PREGEL/COKLAT), serta Platinum F12/F15
   *  dan SB3 E43 tidak memakai Unused pallet & Damage Pallet, sehingga kolom
   *  inputnya tidak ditampilkan (ditandai "–"). */
  const paletCell = (loc: string, name: string, f: "pallet_kosong" | "pallet_rusak") =>
    /frozen|gudang ac/i.test(name) || NO_PALET_LOCS.has(loc) ? (
      <td className="text-center grp-palet text-slate-300">–</td>
    ) : (
      <td className="text-right grp-palet">{inp(loc, f)}</td>
    );

  /** Gudang AC & Gudang Platinum tidak memakai Empty Rack, jadi kolom inputnya
   *  tidak ditampilkan (In Loc memakai nilai yang tersimpan di database). */
  const emptyCell = (loc: string, name: string) =>
    /gudang ac|gudang platinum/i.test(name) ? (
      <td className="text-center grp-inloc text-slate-300">–</td>
    ) : (
      <td className="text-right grp-inloc">{inp(loc, "empty_loc")}</td>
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
              <th rowSpan={2} className="col-sticky">Gudang</th>
              <th rowSpan={2} className="col-sticky-2">Lokasi</th>
              <th rowSpan={2} className="text-right">
                Acuan PP
                <Info text="Angka acuan kapasitas (pallet). Ubah di panel Angka Acuan." />
              </th>
              <th rowSpan={2} className="text-right">
                In Loc
                <Info text="Dihitung otomatis dari Acuan − Empty. Bukan input harian." />
              </th>
              <th colSpan={2} className="text-center bg-blue-600 text-white">
                Kapasitas
              </th>
              <th colSpan={2} className="text-center bg-violet-600 text-white">
                Palet
              </th>
              <th colSpan={3} className="text-center bg-amber-500 text-white">
                Plan Out
              </th>
              <th colSpan={4} className="text-center bg-emerald-600 text-white">
                Plan In
                <Info text="Terisi otomatis dari data Incoming untuk tanggal ini. SKL/Lokal/Import dipetakan ke gudang: CT→Dry/Frozen/AC, SC→SB3, PL→Platinum. Bila ada angka di belakang koma dihitung 1 (pembulatan ke atas) hanya untuk tanggal tsb. Masih bisa diedit manual. Kolom Lansir tidak diautofill (hanya Gudang Frozen CS1, diisi manual)." />
              </th>
            </tr>
            <tr>
              <th className="text-right grp-inloc">Item On Floor</th>
              <th className="text-right grp-inloc">Empty Rack</th>
              <th className="text-right grp-palet">Unused pallet</th>
              <th className="text-right grp-palet">Damage Pallet</th>
              <th className="text-right grp-planout">Lansir</th>
              <th className="text-center grp-planout">LP / Luar Pulau</th>
              <th className="text-right grp-planout auto-col">Interbranch</th>
              <th className="text-right grp-planin">Lansir</th>
              <th className="text-right grp-planin auto-col">SKL</th>
              <th className="text-right grp-planin auto-col">Lokal</th>
              <th className="text-right grp-planin auto-col">Import</th>
            </tr>
          </thead>
          <tbody>
            {visible.map(({ r, inLoc }) => (
              <tr key={r.location_code}>
                <td className="col-sticky">{r.warehouse_name}</td>
                <td className="col-sticky-2 font-mono text-xs">{r.location_code}</td>
                <td className="text-right text-slate-500">
                  {r.capacity_value === null ? "-" : fmtInt(r.capacity_value)}
                </td>
                <td className="text-right font-semibold">{inLoc === null ? "-" : fmtInt(inLoc)}</td>
                <td className="text-right grp-inloc">{inp(r.location_code, "floor")}</td>
                {emptyCell(r.location_code, r.warehouse_name)}
                {paletCell(r.location_code, r.warehouse_name, "pallet_kosong")}
                {paletCell(r.location_code, r.warehouse_name, "pallet_rusak")}
                {lansirCell(r.location_code)}
                {lpCell(r.location_code)}
                {interbranchCell(r.location_code)}
                {planInCell(r.location_code, "plan_in_lansir")}
                {planInCell(r.location_code, "plan_in_skl")}
                {planInCell(r.location_code, "plan_in_lokal")}
                {planInCell(r.location_code, "plan_in_import")}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
