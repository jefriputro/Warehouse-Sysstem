import { queryOne } from "@/lib/db";

export const runtime = "nodejs";

/** Sajikan file SJ yang tersimpan sebagai bytea di database. */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const row = await queryOne<{ file_name: string; mime_type: string | null; data: Buffer | null }>(
    `SELECT file_name, mime_type, data FROM sj_files WHERE id = $1`,
    [Number(id)],
  );
  if (!row || !row.data) return new Response("File tidak ditemukan", { status: 404 });

  const dl = new URL(request.url).searchParams.has("dl");
  return new Response(new Uint8Array(row.data), {
    headers: {
      "content-type": row.mime_type || "application/octet-stream",
      "content-disposition": `${dl ? "attachment" : "inline"}; filename="${encodeURIComponent(row.file_name)}"`,
      "cache-control": "private, max-age=3600",
    },
  });
}
