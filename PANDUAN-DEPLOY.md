# Panduan Deploy: GitHub → Netlify

Tutorial langkah demi langkah untuk mengunggah aplikasi **WHU Warehouse Dashboard 2026**
ke GitHub, lalu men-deploy-nya secara otomatis di Netlify.

---

## Bagian 0 — Persiapan

Pastikan sudah tersedia:

| Perangkat | Keterangan |
| --------- | ---------- |
| **Git** | [git-scm.com/downloads](https://git-scm.com/downloads) — cek dengan `git --version` |
| **Akun GitHub** | [github.com/signup](https://github.com/signup) |
| **Akun Netlify** | [app.netlify.com/signup](https://app.netlify.com/signup) — bisa daftar pakai akun GitHub |
| **Node.js 20.9+** | Untuk menjalankan build di lokal |

> Tips: buka satu jendela **Git Bash** / **PowerShell** di folder proyek (`whu-app`) untuk semua perintah di bawah.

---

## Bagian 1 — Siapkan Proyek Sebelum Di-commit

Agar data sensitif tidak ikut terunggah, periksa `gitignore`:

1. Berkas **`.env.local`** harus berisi koneksi database Anda dan **tidak boleh** masuk ke Git.
   File `.gitignore` proyek ini sudah mengabaikan `.env*`, jadi aman.
2. Pastikan berkas konfigurasi Netlify **`netlify.toml`** ada di root proyek (sudah disediakan).

Cek status Git (belum ada commit apa pun):

```bash
git status
```

Jika muncul pesan `not a git repository`, lanjut ke Bagian 2.

---

## Bagian 2 — Membuat Repositori di GitHub

1. Buka [github.com/new](https://github.com/new).
2. Isi:
   - **Repository name**: `whu-app` (atau nama lain).
   - **Visibility**: pilih **Private** jika data bersifat internal, atau **Public**.
   - **JANGAN** centang "Add a README file" / ".gitignore" / "license" (biarkan kosong).
3. Klik **Create repository**.
4. Salin URL repositori yang muncul, contoh:
   `https://github.com/USERNAME/whu-app.git`

---

## Bagian 3 — Unggah Kode ke GitHub dari Komputer

Jalankan perintah berikut di folder proyek (`whu-app`), ganti `USERNAME` dengan akun GitHub Anda:

```bash
# 1. Inisialisasi repositori Git lokal
git init

# 2. Tandai semua berkas untuk commit pertama
git add .

# 3. Buat commit pertama
git commit -m "Initial commit: WHU Warehouse Dashboard"

# 4. Set branch utama menjadi 'main'
git branch -M main

# 5. Hubungkan ke repositori GitHub
git remote add origin https://github.com/USERNAME/whu-app.git

# 6. Unggah ke GitHub
git push -u origin main
```

> **Login:** saat `git push` diminta kredensial, gunakan **Personal Access Token** (bukan password).
> Buat token di GitHub → **Settings → Developer settings → Personal access tokens → Tokens (classic)**
> → **Generate new token**, beri scope `repo`. Salin token dan pakai sebagai password.
>
> Alternatif lebih mudah: pakai **GitHub Desktop** ([desktop.github.com](https://desktop.github.com)).
> Klik **Add local repository** → pilih folder proyek → **Publish repository**.

Setelah selesai, buka halaman repo di GitHub — semua berkas (kecuali `.env.local`) akan terlihat.

---

## Bagian 4 — Import Proyek ke Netlify

1. Masuk ke [app.netlify.com](https://app.netlify.com).
2. Klik **Add new site** → **Import an existing project**.
3. Pilih **Deploy with GitHub** → izinkan Netlify mengakses akun GitHub Anda.
4. Pilih repositori **`whu-app`** yang baru dibuat.
5. Netlify akan mendeteksi **Next.js** secara otomatis. Konfirmasi pengaturan build
   (biasanya sudah terbaca dari `netlify.toml`):

   | Pengaturan | Nilai |
   | ---------- | ----- |
   | **Build command** | `npm run build` |
   | **Publish directory** | `.next` |
   | **Node version** | `22` |

6. **JANGAN** klik Deploy dulu — lanjut ke Bagian 5 untuk mengisi variabel database.

---

## Bagian 5 — Set Variabel Lingkungan (WAJIB)

Aplikasi membutuhkan koneksi ke database Neon. Tanpa ini, halaman akan error.

1. Di halaman konfigurasi Netlify (atau nanti di **Site configuration → Environment variables**).
2. Tambahkan variabel:

   | Key | Value |
   | --- | ----- |
   | `DATABASE_URL` | Connection string Neon Anda, contoh `postgresql://user:pass@host/db?sslmode=require` |

3. Simpan.

> Ambil string koneksi dari dashboard **Neon** → pilih project → **Connection string**.
> Gunakan connection string **pooled** (dengan `-pooler` di host) untuk serverless.

---

## Bagian 6 — Deploy

1. Klik **Deploy site**.
2. Tunggu proses build (biasanya 1–3 menit). Lihat log jika ada error.
3. Setelah selesai, Netlify memberi URL publik, contoh:
   `https://whu-app-xxxx.netlify.app`
4. Buka URL tersebut — aplikasi siap dipakai.

---

## Bagian 7 — Update Otomatis di Kemudian Hari

Setelah repo terhubung, setiap `git push` akan otomatis memicu build & deploy baru:

```bash
git add .
git commit -m "Perubahan fitur X"
git push
```

Netlify akan men-deploy versi terbaru secara otomatis. Anda bisa memantau di tab **Deploys**.

---

## Troubleshooting

| Masalah | Penyebab & Solusi |
| ------- | ----------------- |
| Build gagal: `Unsupported Next.js version` | Runtime Next.js di Netlify belum mendukung versi Next terbaru. Turunkan versi Next, atau hubungi dukungan Netlify. |
| Halaman error 500 / "connection refused" | `DATABASE_URL` belum diset atau salah. Periksa di **Site configuration → Environment variables**, lalu **Deploys → Trigger deploy → Clear cache and deploy site**. |
| `git push` diminta password berulang | Gunakan Personal Access Token, atau pakai GitHub Desktop. |
| Upload Surat Jalan gagal | Pastikan tabel `sj_files` di Neon punya kolom `data` (bytea). Skema bisa dicek di Neon → SQL Editor. |
| Export Excel timeout | Dataset besar butuh waktu lama. Ini normal jika data sangat besar. |

---

## Ringkasan Alur

```
Kode lokal  →  git push  →  GitHub repo  →  Netlify (auto build)  →  URL publik
                                    ↑
                        setiap push berikutnya = deploy ulang otomatis
```
