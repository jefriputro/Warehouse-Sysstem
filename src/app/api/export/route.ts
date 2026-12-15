import { buildExportWorkbook, exportFilename } from "@/lib/export";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Unduh seluruh data aplikasi + grafik sebagai berkas Excel. */
export async function GET() {
  const buf = await buildExportWorkbook();
  const filename = exportFilename();
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
