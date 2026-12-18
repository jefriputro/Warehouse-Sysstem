import { query } from "@/lib/db";
import { fmtDate, todayISO } from "@/lib/format";
import { getLastSjDate } from "@/lib/queries";
import { SjOcrUploader } from "@/components/SjOcrUploader";
import { SjTerbitToggle, SjDeleteRow } from "@/components/SjProgressControls";
import { SjKendaraanCard, type SjFileMeta } from "@/components/SjKendaraanCard";
import { Info } from "@/components/Tooltip";

export const dynamic = "force-dynamic";

type SP = Record<string, string | string[] | undefined>;
const s = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

type Row = {
  id: number;
  customer: string | null;
  jenis_kendaraan: string | null;
  order_nbr: string;
  source_site: string | null;
  description: string | null;
  sj_terbit: boolean;
};

type FileRow = SjFileMeta & { progress_id: number };

type Group = {
  key: string;
  customer: string | null;
  jenis: string | null;
  rows: Row[];
  terbit: boolean;
  anchorId: number;
  files: FileRow[];
};

export default async function SjProgressPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const tanggal = s(sp.date) ?? (await getLastSjDate()) ?? todayISO();

  const [dates, rows, files] = await Promise.all([
    query<{ tanggal: string }>(
      `SELECT DISTINCT to_char(tanggal,'YYYY-MM-DD') AS tanggal
         FROM sj_progress ORDER BY tanggal DESC LIMIT 60`,
    ),
    query<Row>(
      `SELECT id, customer, jenis_kendaraan, order_nbr, source_site, description, sj_terbit
         FROM sj_progress
        WHERE tanggal = $1
        ORDER BY customer NULLS LAST, jenis_kendaraan NULLS LAST, order_nbr`,
      [tanggal],
    ),
    query<FileRow>(
      `SELECT f.id, f.progress_id, f.jenis_file, f.file_name, f.size_bytes
         FROM sj_files f JOIN sj_progress p ON p.id = f.progress_id
        WHERE p.tanggal = $1 ORDER BY f.uploaded_at`,
      [tanggal],
    ),
  ]);

  const groups: Group[] = [];
  for (const r of rows) {
    const key = `${r.customer ?? ""}|${r.jenis_kendaraan ?? ""}`;
    let g = groups.find((x) => x.key === key);
    if (!g) {
      g = {
        key,
        customer: r.customer,
        jenis: r.jenis_kendaraan,
        rows: [],
        terbit: true,
        anchorId: r.id,
        files: [],
      };
      groups.push(g);
    }
    g.rows.push(r);
    if (!r.sj_terbit) g.terbit = false;
  }
  for (const g of groups) g.files = files.filter((f) => f.progress_id === g.anchorId);

  const totalOrder = rows.length;
  const totalKendaraan = groups.length;
  const terbitCount = groups.filter((g) => g.terbit).length;
  const lengkapCount = groups.filter(
    (g) =>
      g.files.some((f) => f.jenis_file === "pdf") &&
      g.files.some((f) => f.jenis_file === "excel") &&
      g.files.filter((f) => f.jenis_file === "foto").length >= 3,
  ).length;

  const Stat = ({ label, value, sub }: { label: string; value: string; sub?: string }) => (
    <div className="card p-4">
      <div className="text-xs font-semibold text-slate-500">{label}</div>
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-[11px] text-slate-500">{sub ?? ""}</div>
    </div>
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">SJ Progress — Rekap Kirim &amp; Surat Jalan</h1>
          <p className="text-sm text-slate-500">
            Unggah screenshot rekap kirim, hasil OCR otomatis dikategorikan ke tabel. Pantau penerbitan surat jalan dan
            kelengkapan file per jenis kendaraan.
          </p>
        </div>
        <form className="flex flex-wrap items-end gap-2">
          <div>
            <label className="text-[11px] font-semibold text-slate-500">Tanggal rekap</label>
            <input type="date" name="date" defaultValue={tanggal} className="inp w-auto py-1" />
          </div>
          <button className="btn btn-primary">Tampilkan</button>
        </form>
      </header>

      {dates.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-500">Tanggal tersedia:</span>
          {dates.map((d) => (
            <a
              key={d.tanggal}
              href={`/sj-progress?date=${d.tanggal}`}
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                d.tanggal === tanggal ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {fmtDate(d.tanggal)}
            </a>
          ))}
        </div>
      )}

      <SjOcrUploader today={todayISO()} />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total Order / SJ" value={String(totalOrder)} sub={`${totalKendaraan} jenis kendaraan`} />
        <Stat
          label="Surat Jalan Terbit"
          value={`${terbitCount}/${totalKendaraan}`}
          sub={totalKendaraan ? `${Math.round((terbitCount / totalKendaraan) * 100)}% jenis kendaraan` : "-"}
        />
        <Stat
          label="Kelengkapan File Lengkap"
          value={`${lengkapCount}/${totalKendaraan}`}
          sub="PDF + Excel + min. 3 foto"
        />
        <Stat label="File Terunggah" value={String(files.length)} sub={`tanggal ${fmtDate(tanggal)}`} />
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3">
          <h2 className="flex items-center text-sm font-bold text-slate-800">
            Rekap Kirim — {fmtDate(tanggal)}
            <Info text="Tabel hasil kategorisasi otomatis screenshot rekap kirim. Centang 'SJ Terbit' bila surat jalan sudah diterbitkan." />
          </h2>
        </div>
        <div className="max-h-[65vh] overflow-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Jenis Kendaraan</th>
                <th>Order Nbr.</th>
                <th>Source Site</th>
                <th>Description</th>
                <th>SJ Terbit</th>
                <th className="text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) =>
                g.rows.map((r, i) => (
                  <tr key={r.id}>
                    {i === 0 && (
                      <td rowSpan={g.rows.length} className="align-middle font-semibold">
                        {g.customer ?? "-"}
                      </td>
                    )}
                    {i === 0 && (
                      <td rowSpan={g.rows.length} className="align-middle whitespace-normal">
                        {g.jenis ?? "-"}
                      </td>
                    )}
                    <td className="font-mono text-xs">{r.order_nbr}</td>
                    <td>{r.source_site ?? "-"}</td>
                    {i === 0 && (
                      <td rowSpan={g.rows.length} className="max-w-[320px] align-middle whitespace-normal text-xs text-slate-600">
                        {g.rows.find((x) => x.description)?.description ?? "-"}
                      </td>
                    )}
                    {i === 0 && (
                      <td rowSpan={g.rows.length} className="align-middle">
                        <SjTerbitToggle tanggal={tanggal} kendaraan={g.jenis} checked={g.terbit} />
                      </td>
                    )}
                    <td className="text-right">
                      <SjDeleteRow id={r.id} />
                    </td>
                  </tr>
                )),
              )}
              {!groups.length && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    Belum ada data rekap kirim untuk {fmtDate(tanggal)}. Unggah screenshot pada panel di atas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="flex items-center text-sm font-bold text-slate-800">
            Kelengkapan Surat Jalan per Kendaraan
            <Info text="Untuk setiap jenis kendaraan: unggah hasil scan surat jalan (PDF), file Excel surat jalan, minimal 3 foto kendaraan, dan file lain bila ada." />
          </h2>
          <p className="text-[11px] text-slate-500">
            PDF · Excel · min. 3 foto kendaraan · file lain (opsional). File tersimpan di server, metadata tercatat di
            database.
          </p>
        </div>
        {groups.map((g) => (
          <SjKendaraanCard
            key={g.key}
            progressId={g.anchorId}
            jenis={g.jenis ?? "(tanpa jenis kendaraan)"}
            customer={g.customer}
            orderCount={g.rows.length}
            files={g.files}
          />
        ))}
        {!groups.length && (
          <div className="card p-6 text-center text-sm text-slate-400">
            Belum ada kendaraan pada tanggal ini.
          </div>
        )}
      </section>
    </div>
  );
}
