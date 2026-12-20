# WebSurkem — Pusat Pelayanan Digital Surat Kematian

WebSurkem adalah aplikasi web layanan pengajuan dan verifikasi surat keterangan kematian digital berbasis **Next.js 16 (App Router)**, **Better Auth 1.7.30**, **Prisma 7**, dan **PostgreSQL**, yang dikembangkan terintegrasi untuk mata kuliah Pengembangan Aplikasi Web (Milestone 3 / `v0.3`), Keamanan Komputasi dan Siber (`sec-0.3`), dan Kriptografi (`v0.3`).

## Perkembangan Fitur (v0.1 – v0.3)

- **Milestone 1–2 (`v0.1`–`v0.2`):** Formulir pengajuan warga (`/pengajuan`), dasbor verifikasi (`/dashboard`, `/dashboard/[id]`), cek status publik (`/unduh`), penyimpanan PostgreSQL + Prisma 7, serta enkripsi kolom sensitif (NIK).
- **Milestone 3 (`v0.3`):**
  - **RESTful API v1 (RFC 9457 Problem Details):** `/api/v1/reports`, `/api/v1/reports/[registrationNumber]`, `/api/v1/reports/[registrationNumber]/reporter-profile`, `/api/v1/pengguna`, dan `/api/v1/cuaca`.
  - **Integrasi Layanan Eksternal:** Integrasi prakiraan cuaca Open-Meteo melalui `/api/v1/cuaca` (`lib/eksternal/cuaca.ts`) lengkap dengan indikator *loading*, *timeout*, dan fallback aman saat layanan eksternal gagal.
  - **Autentikasi & Otorisasi Server-Side:** Better Auth (`scrypt`, cookie sesi `HttpOnly`), RBAC 3 peran (`PENGGUNA`, `RTRW`, `ADMIN`), cakupan kepemilikan (`pemilikId`) & wilayah (`PetugasWilayah`), rate limiting login (`/api/auth/sign-in/email`), security headers (`next.config.mjs`), serta logging kejadian keamanan (`lib/log.ts`).
  - **Dokumentasi OpenAPI:** Spesifikasi API v1 pada [docs/api/openapi.yaml](docs/api/openapi.yaml).

## Arsitektur Singkat

- **Frontend & Route Handlers (`app/`):** Next.js 16 App Router (Server Components, Server Actions, dan Route Handlers `/api/v1/**` serta `/api/auth/[...all]`).
- **DAL, Otorisasi & Layanan (`lib/`):** `lib/dal.ts` (validasi sesi Better Auth), `lib/otorisasi.ts` (matriks izin), `lib/layanan/death-report.ts` (query terbatasi cakupan), dan `lib/log.ts` (log keamanan terstruktur).
- **Database (`backend/prisma/`):** PostgreSQL diakses lewat Prisma 7 (`@prisma/adapter-pg`), dengan enkripsi nilai NIK di `backend/src/security/sensitive-data.js`.

## Konfigurasi Lingkungan

Salin berkas contoh environment tanpa menaruh secret di repository:

- Frontend: `surkem/.env.example` -> `surkem/.env` (`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `DATABASE_URL`)
- Backend: `surkem/backend/.env.example` -> `surkem/backend/.env` (`DATABASE_URL`, `DATA_ENCRYPTION_KEY`)

## Menjalankan & Menguji Produk

```bash
# 1. Jalankan server development (Next.js :3000 + backend :5000)
npm run dev

# 2. Jalankan seluruh pengujian otomatis Vitest (34 tests)
npx vitest run

# 3. Periksa security headers
node scripts/cek-header.mjs http://localhost:3000
```

## Tautan Dokumentasi Terkait

- **Pemweb Milestone 3:** [docs/api/openapi.yaml](docs/api/openapi.yaml) | [docs/keamanan.md](docs/keamanan.md) | [docs/praktikum/modul-10.md](docs/praktikum/modul-10.md) | [docs/praktikum/modul-11.md](docs/praktikum/modul-11.md)
- **Keamanan Siber (Tugas 3 / `sec-0.3`):** [keamanansiber/Tugas 3/README.md](keamanansiber/Tugas%203/README.md)
- **Kriptografi (Tugas 3 / `v0.3`):** [kripto/Tugas 3/README.md](kripto/Tugas%203/README.md)
