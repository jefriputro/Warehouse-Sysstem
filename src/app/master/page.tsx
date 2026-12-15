import { query } from "@/lib/db";
import { getFieldHelp, getPalletCategories } from "@/lib/queries";
import { ProductGrid, type GridProduct } from "@/components/ProductGrid";
import { ProductTools } from "@/components/ProductTools";

type SP = Record<string, string | string[] | undefined>;
const s = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const LIMIT = 300;

function colIdx(letter: string): number {
  let n = 0;
  for (const ch of letter.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

export default async function MasterPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const q = (s(sp.q) ?? "").trim();

  const [help, categories] = await Promise.all([getFieldHelp("DB"), getPalletCategories()]);

  const where = q ? `WHERE code ILIKE $1 OR new_code ILIKE $1 OR description ILIKE $1` : "";
  const params = q ? [`%${q}%`] : [];
  const products = await query<Omit<GridProduct, "caps">>(
    `SELECT id, group_name, kelompok_produk, code, new_code, description, type_product, storage
       FROM product_master ${where} ORDER BY id LIMIT ${LIMIT}`,
    params,
  );

  const ids = products.map((p) => p.id);
  const capRows = ids.length
    ? await query<{ product_id: string; pallet_category_id: number; items_per_pallet: string | null }>(
        `SELECT product_id, pallet_category_id, items_per_pallet
           FROM product_pallet_capacity WHERE product_id = ANY($1::bigint[])`,
        [ids],
      )
    : [];
  const capMap = new Map<string, number | null>();
  for (const c of capRows) capMap.set(`${c.product_id}:${c.pallet_category_id}`, c.items_per_pallet === null ? null : Number(c.items_per_pallet));

  const grid: GridProduct[] = products.map((p) => {
    const caps: Record<number, number | null> = {};
    for (const c of categories) caps[c.id] = capMap.get(`${p.id}:${c.id}`) ?? null;
    return { ...p, caps };
  });

  const total = await query<{ n: string }>(`SELECT COUNT(*) AS n FROM product_master`);

  // PP — Pallet Position (layout mentah dari sheet PP)
  const pp = await query<{ row_idx: number; col_letter: string; value_text: string | null; value_num: string | null }>(
    `SELECT row_idx, col_letter, value_text, value_num FROM pp_layout ORDER BY row_idx, col_letter`,
  );
  let maxCol = 0;
  const cell = new Map<string, string>();
  let maxRow = 0;
  for (const r of pp) {
    const ci = colIdx(r.col_letter);
    maxCol = Math.max(maxCol, ci);
    maxRow = Math.max(maxRow, r.row_idx);
    cell.set(`${r.row_idx}:${ci}`, r.value_text ?? (r.value_num ?? "").toString());
  }
  const ppRows = Array.from({ length: maxRow }, (_, i) => i + 1);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Product Master (DB)</h1>
          <p className="text-sm text-slate-500">
            Acuan produk &amp; jumlah item per palet · {Number(total[0]?.n ?? 0).toLocaleString("id-ID")} produk
          </p>
        </div>
        <form className="flex w-full flex-wrap items-center gap-2 sm:w-auto" method="get">
          <input
            name="q"
            defaultValue={q}
            placeholder="Cari code / inventory ID / deskripsi…"
            className="inp py-1.5 w-full sm:w-72"
          />
          <button className="btn btn-primary" type="submit">Cari</button>
        </form>
      </header>

      <ProductTools />

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3">
          <h2 className="text-sm font-bold text-slate-800">
            Daftar Produk{" "}
            <span className="text-[11px] font-normal text-slate-400">
              (menampilkan {grid.length} dari {LIMIT} · sel in-palet dapat langsung diubah)
            </span>
          </h2>
        </div>
        <ProductGrid products={grid} categories={categories} help={help} />
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3">
          <h2 className="text-sm font-bold text-slate-800">PP — Pallet Position (panduan)</h2>
          <p className="text-[11px] text-slate-500">
            Susunan rak &amp; level lokasi palet Dry/Frozen beserta total lokasi per kategori.
          </p>
        </div>
        <div className="overflow-auto max-h-[60vh]">
          <table className="tbl">
            <tbody>
              {ppRows.map((r) => (
                <tr key={r}>
                  {Array.from({ length: maxCol + 1 }, (_, c) => {
                    const v = cell.get(`${r}:${c}`) ?? "";
                    const isHeaderRow = r <= 4;
                    return (
                      <td
                        key={c}
                        className={`border border-slate-100 px-2 py-1 text-center text-[11px] ${
                          isHeaderRow ? "bg-slate-50 font-semibold" : ""
                        }`}
                      >
                        {v}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
