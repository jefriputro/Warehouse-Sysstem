import { query } from "@/lib/db";
import { getCapacityConfig, getPalletCategories } from "@/lib/queries";
import type { Warehouse } from "@/lib/queries";
import { WarehouseManager, PalletCategoryManager } from "@/components/SettingsManagers";
import { CapacityEditor } from "@/components/CapacityEditor";
import { ExportExcelButton } from "@/components/ExportExcelButton";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [warehouses, categories, capacity] = await Promise.all([
    // Settings menampilkan SEMUA gudang (termasuk yang non-aktif)
    query<Warehouse>(
      `SELECT id, code, name, grp, kind, sort_order, active
         FROM warehouse ORDER BY sort_order NULLS LAST, name`,
    ),
    getPalletCategories(),
    getCapacityConfig(),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-bold text-slate-900">Pengaturan</h1>
        <p className="text-sm text-slate-500">
          Kelola gudang, kategori in-palet, dan angka acuan kapasitas agar data dapat terus diperbarui.
        </p>
      </header>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3">
          <h2 className="text-sm font-bold text-slate-800">Export Data</h2>
          <p className="text-[11px] text-slate-500">
            Unduh seluruh data dari semua menu (Dashboard, WC Report, Item Summary, Incoming, Outgoing,
            WHU, Product Master, Pengaturan) beserta grafiknya dalam satu berkas Excel.
          </p>
        </div>
        <div className="p-5">
          <ExportExcelButton />
        </div>
      </section>

      <WarehouseManager warehouses={warehouses} />
      <PalletCategoryManager categories={categories} />
      <CapacityEditor rows={capacity} />
    </div>
  );
}
