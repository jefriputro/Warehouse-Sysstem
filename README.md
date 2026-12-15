# WHU Warehouse Dashboard 2026

Aplikasi web manajemen gudang: WHU, Incoming, Outgoing, Item Summary, Warehouse Condition Report,
Product Master, dan rekap Surat Jalan. Dibangun dengan **Next.js 16**, **TypeScript**,
**Tailwind CSS**, dan database **Neon PostgreSQL**.

## Menjalankan di lokal

```bash
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000).

## Variabel Lingkungan

Buat berkas `.env.local` di root proyek (lihat contoh di bawah) — **berkas ini tidak di-commit**.

```env
DATABASE_URL=postgresql://<user>:<password>@<host>/<db>?sslmode=require
```

| Variabel       | Wajib | Keterangan                                              |
| -------------- | ----- | ------------------------------------------------------- |
| `DATABASE_URL` | Ya    | Connection string Neon PostgreSQL (dengan `sslmode=require`). |

## Deploy ke Netlify

Proyek ini sudah disiapkan untuk deploy di Netlify melalui koneksi Git repo.

### 1. Siapkan repositori Git

```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin <url-repo-anda>
git push -u origin main
```

### 2. Sambungkan ke Netlify

1. Masuk ke [app.netlify.com](https://app.netlify.com) → **Add new site** → **Import an existing project**.
2. Pilih penyedia Git (GitHub/GitLab/Bitbucket) dan repo aplikasi ini.
3. Netlify akan mendeteksi Next.js otomatis. Konfigurasi build diambil dari `netlify.toml`:
   - **Build command**: `npm run build`
   - **Publish directory**: `.next`
   - **Node version**: `22` (diatur lewat `NODE_VERSION` di `netlify.toml`).
4. Pada bagian **Site settings → Environment variables**, tambahkan:
   - `DATABASE_URL` = connection string Neon Anda.
5. Klik **Deploy site**.

Setiap `git push` berikutnya akan memicu build & deploy otomatis.

### Catatan teknis

- **Basis data**: seluruh data dibaca/ditulis langsung ke Neon pada setiap request.
- **Upload Surat Jalan**: isi file disimpan sebagai kolom `bytea` di tabel `sj_files`
  (bukan filesystem), agar tetap berfungsi di lingkungan serverless Netlify yang
  filesystem-nya read-only/ephemeral.
- **Export Excel**: dibuat di sisi server (`/api/export`) memakai `exceljs`. Karena
  komputasi bisa memakan waktu, pastikan fungsi memiliki timeout yang memadai untuk
  dataset besar.
