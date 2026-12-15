import path from "path";
import { pool } from "@/lib/db";

export const runtime = "nodejs";

const JENIS = new Set(["pdf", "excel", "foto", "lainnya"]);

/**
 * Terima unggahan multipart (PDF / Excel / foto / file lain) lalu simpan isinya
 * ke kolom bytea di Neon. Pendekatan ini dipakai agar berfungsi di lingkungan
 * serverless (Netlify) yang filesystem-nya read-only/ephemeral.
 */
export async function POST(request: Request) {
  const form = await request.formData();
  const progressId = Number(form.get("progress_id"));
  if (!progressId) {
    return Response.json({ ok: false, error: "progress_id tidak valid" }, { status: 400 });
  }
  const jenisRaw = String(form.get("jenis_file") ?? "lainnya");
  const jenisFile = JENIS.has(jenisRaw) ? jenisRaw : "lainnya";
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) {
    return Response.json({ ok: false, error: "Tidak ada file yang diunggah" }, { status: 400 });
  }

  const inserted: unknown[] = [];
  for (const f of files) {
    const buf = Buffer.from(await f.arrayBuffer());
    const ext = path.extname(f.name).slice(0, 12);
    const stored = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
    const res = await pool.query(
      `INSERT INTO sj_files (progress_id, jenis_file, file_name, stored_name, mime_type, size_bytes, data)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, jenis_file, file_name, mime_type, size_bytes`,
      [progressId, jenisFile, f.name, stored, f.type || null, f.size, buf],
    );
    inserted.push(res.rows[0]);
  }
  return Response.json({ ok: true, rows: inserted });
}
