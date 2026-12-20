# Dokumen Teknis Modul 11 — Laboratorium Keamanan Aplikasi Web

Nama/NIM   : Alifa Fatin Ramadhani/105224019
Repositori : https://github.com/alifafatin/PraktikumPAW

## 1. Pernyataan Batas Etis dan Lingkungan Uji

- **Pernyataan Batas Etis:** Seluruh pengujian keamanan pada Modul 11 dilakukan secara lokal terhadap aplikasi dan database milik sendiri untuk keperluan praktikum rekayasa keamanan web. Tidak ada pengujian terhadap sistem pihak ketiga, layanan produksi, atau data nyata warga; seluruh data laporan kematian yang digunakan bersifat sintetis.
- **Target:** `http://localhost:3000` (Next.js App Router) dan backend pendamping di `http://localhost:5000`, pada branch `praktikum/modul-11`.
- **Versi Runtime & Dependensi:**
  - `node -v`: `v22.14.0`
  - `next`: `16.4.5`
  - `better-auth`: `1.7.30`
  - `@prisma/client`: `7.10.1` (`surkem/backend`)
- **Akun Sintetis yang Dipakai:**
  - **Ani** (`ani@contoh.test`, ID: `eKcY9vF8KsYTanjCB6iN8mIg2yU2CcHQ`, peran: `PENGGUNA`) — memiliki 2 data `DeathReport` sintetis (`SRK-ANI-2026-001` berstatus `CERTIFICATE_ISSUED` dan `SRK-ANI-2026-002` berstatus `AWAITING_RTRW_APPROVAL`).
  - **Budi** (`budi@contoh.test`, ID: `8iKnog4yofezjtoB4lX22p4wi88EmhIO`, peran: `PENGGUNA`).
  - **Admin** (`admin@contoh.test`, ID: `WlplN6ErcRm62tYCRuQVi4EuKueS9G7j`, peran: `ADMIN`).
- **Isolasi Sesi Uji:** Cookie sesi disimpan di direktori `.lab/` yang sudah dicatat pada `.gitignore` agar tidak pernah masuk ke repository.

## 2. Matriks Akses dan Uji Akses Tidak Sah

- **Matriks Akses (diperbarui dari Modul 10):**

| Resource / Aksi | Tamu | PENGGUNA (Ani/Budi) | RTRW | ADMIN (Dukcapil) |
|---|---:|---:|---:|---:|
| Cek status publik (`/unduh`) | Ya | Ya | Ya | Ya |
| Baca daftar/detail laporan (`/api/v1/reports/**`) | 401 | Milik sendiri (`pemilikId`) | Wilayah tugas (`PetugasWilayah`) | Semua |
| Mutasi catatan laporan (`PATCH /api/v1/reports/[registrationNumber]`) | 401 | Milik sendiri (`404` jika milik orang lain) | Wilayah tugas (transisi RT/RW) | Semua (termasuk terbitkan akta) |
| Hapus laporan (`DELETE /api/v1/reports/[registrationNumber]`) | 401 | Milik sendiri (`404` jika milik orang lain) | 403 | Semua |
| Lihat daftar akun (`/api/v1/pengguna`) | 401 | 403 | 403 | Ya |

- **Hasil Uji `PATCH` Budi terhadap Laporan Ani (`SRK-ANI-2026-001`):**
  - **Sebelum Mitigasi (`200 OK`):** Menggunakan versi rentan sementara (`// LAB, RENTAN: login diperiksa, kepemilikan tidak`) yang hanya memeriksa `ambilSesi()` tanpa filter `pemilikId`. Request `PATCH` dari sesi Budi (`.lab/budi.txt`) berhasil mengubah `notes` menjadi `"Diubah oleh Budi (IDOR)"` dengan respons `HTTP/1.1 200 OK`. Bukti lengkap tersimpan di [docs/bukti/a01-sebelum.txt](../bukti/a01-sebelum.txt).
  - **Sesudah Mitigasi (`404 Not Found`):** Endpoint `PATCH` di [app/api/v1/reports/[registrationNumber]/route.ts](../../app/api/v1/reports/%5BregistrationNumber%5D/route.ts) divalidasi dengan `z.strictObject`, menerapkan cakupan `cakupanDataPengajuan(pengguna)` (`{}` untuk `ADMIN`, `{ pemilikId: pengguna.id }` untuk `PENGGUNA`), dan memakai `prisma.deathReport.updateMany({ where: { registrationNumber: id.data, ...cakupan }, data: input.data })`. Jika `count === 0`, sistem memanggil `catatKejadian("akses_ditolak", ...)` dan mengembalikan `404 Not Found` agar keberadaan data milik pengguna lain tidak bocor. Bukti tersimpan di [docs/bukti/a01-sesudah.txt](../bukti/a01-sesudah.txt). Verifikasi ulang dengan sesi Ani dan Admin tetap menghasilkan `200 OK`.
- **Keluaran `npx vitest run tests/api/report-idor.test.ts`:**
  File uji regresi [tests/api/report-idor.test.ts](../../tests/api/report-idor.test.ts) menguji tiga skenario (tanpa sesi `401`, `PENGGUNA` Budi `404` dengan filter `pemilikId: "u-budi"`, dan `ADMIN` `200` tanpa pembatasan `pemilikId`):

```text
 RUN  v5.1.2 D:/Pengembangan Web (Matkul)/WebSurkem/PraktikumPAW/surkem

 ✓ tests/api/report-idor.test.ts (3 tests) 64ms

 Test Files  1 passed (1)
      Tests  3 passed (3)
```

## 3. Analisis dan Mitigasi Injection (A05)

- **SQL Injection (`GET /api/v1/reports?q=`):**
  - **Kode Rentan (sementara):** Pada [lib/layanan/death-report.ts](../../lib/layanan/death-report.ts), fungsi sementara `cariPengajuanRentan(q)` menggunakan `prisma.$queryRawUnsafe` dengan interpolasi string langsung:
    ```ts
    `SELECT "registrationNumber", "status", "deceasedName" FROM "DeathReport" WHERE "status" = 'CERTIFICATE_ISSUED' AND "deceasedName" ILIKE '%${q}%'`
    ```
  - **Payload Uji:** `q=%' OR 1=1-- ` (via `curl.exe -s -b .lab/ani.txt -G --data-urlencode "q=%' OR 1=1-- " http://localhost:3000/api/v1/reports`).
  - **Bukti Sebelum:** Respons di [docs/bukti/a05-sqlsebelum.txt](../bukti/a05-sqlsebelum.txt) membocorkan 8 laporan lintas pemilik termasuk status non-terbit (`AWAITING_RTRW_APPROVAL` dan `ED25519_SIGNED`).
  - **Kode Perbaikan:** Diganti dengan `cariPengajuanAman(pengguna, q)` di [lib/layanan/death-report.ts](../../lib/layanan/death-report.ts) menggunakan query builder Prisma berparameter (`contains: q, mode: "insensitive"`, `take: 50`, scoped `cakupanDataPengajuan`) dan validasi `q: z.string().trim().max(50).optional()` pada `listQuerySchema` di [app/api/v1/reports/route.ts](../../app/api/v1/reports/route.ts).
  - **Bukti Sesudah:** Pengujian payload yang sama menghasilkan array kosong `{"reports":[]}` di [docs/bukti/a05-sql-sesudah.txt](../bukti/a05-sql-sesudah.txt).
- **Stored XSS (`/dashboard/[id]`):**
  - **Sebelum Mitigasi:** Pada [app/dashboard/[id]/page.tsx](../../app/dashboard/%5Bid%5D/page.tsx), kolom `Penyebab Kematian` (`report.deceased.causeOfDeath`) sementara dirender dengan `dangerouslySetInnerHTML={{ __html: report.deceased.causeOfDeath }}`. Payload `<img src=x onerror=alert(1)>` pada `SRK-ANI-2026-001` memicu dialog JavaScript `alert("1")` di browser. Tangkapan layar tersimpan di [docs/bukti/a05-xss-sebelum.png](../bukti/a05-xss-sebelum.png).
  - **Sesudah Mitigasi:** `dangerouslySetInnerHTML` dihapus dan diganti rendering teks standar React `{report.deceased.causeOfDeath}`. Pengujian ulang memastikan tidak ada dialog `alert` yang muncul dan payload tampil sebagai teks biasa. Tangkapan layar tersimpan di [docs/bukti/a05-xss-sesudah.png](../bukti/a05-xss-sesudah.png). Pemeriksaan `git grep -n "dangerouslySetInnerHTML\|queryRawUnsafe"` memastikan tidak ada sisa kode rentan pada kode aplikasi.

## 4. Konfigurasi dan Rantai Pasok (A02, A03)

- **Keluaran `scripts/cek-header.mjs` Sebelum dan Sesudah:**
  - **Sebelum (`node scripts/cek-header.mjs http://localhost:3000`):**
    ```text
    Target: http://localhost:3000 (HTTP 200)
    content-security-policy: (tidak ada)
    x-frame-options: (tidak ada)
    x-content-type-options: (tidak ada)
    referrer-policy: (tidak ada)
    permissions-policy: (tidak ada)
    strict-transport-security: (tidak ada)
    ```
  - **Sesudah penambahan `headers()` di [next.config.mjs](../../next.config.mjs):**
    ```text
    Target: http://localhost:3000 (HTTP 200)
    content-security-policy: default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' http://localhost:5000; frame-ancestors 'none'; base-uri 'self'; form-action 'self'
    x-frame-options: DENY
    x-content-type-options: nosniff
    referrer-policy: strict-origin-when-cross-origin
    permissions-policy: camera=(), microphone=(), geolocation=()
    strict-transport-security: (tidak ada)
    ```
  - **Isi CSP dan Alasannya:** `default-src 'self'` membatasi seluruh sumber ke origin aplikasi sendiri; `script-src 'self' 'unsafe-inline'` (ditambah `'unsafe-eval'` khusus `development`) dibutuhkan oleh hidrasi skrip inline Next.js App Router; `style-src 'self' 'unsafe-inline'` mendukung style inline Tailwind/Next.js; `img-src 'self' data: blob:` dan `font-src 'self' data:` untuk aset lokal; `connect-src 'self' http://localhost:5000` mengizinkan panggilan ke backend Surkem; `frame-ancestors 'none'`, `base-uri 'self'`, dan `form-action 'self'` mencegah clickjacking, pembajakan `<base>`, serta pengiriman form ke domain eksternal. `Strict-Transport-Security` tidak diset pada HTTP lokal (`localhost`) dan disiapkan untuk deployment HTTPS.
- **Pemeriksaan Secrets:** `git ls-files "*.env*" "surkem/*.env*"` hanya menemukan template `.env.example` (`surkem/.env.example` dan `surkem/backend/.env.example`), tidak ada file `.env` yang terlacak Git. Pemindaian `git grep` pada `surkem/app`, `surkem/lib`, dan `surkem/components` tidak menemukan secret atau kredensial *hardcoded*.
- **Keluaran `npm audit` Sebelum dan Sesudah serta Triase Temuan:**
  - **Sebelum (`npm --prefix surkem audit`):** `9 vulnerabilities (8 moderate, 1 critical)` pada `cross-spawn` (critical), `minimatch` (moderate, via `@typescript-eslint/*`), dan `semver` (moderate).
  - **Sesudah (`npm --prefix surkem audit fix` lalu `npm --prefix surkem audit`):** `found 0 vulnerabilities` (417 paket diaudit).
  - **Triase `surkem/backend` (`npm --prefix surkem/backend audit`):** ditemukan `5 vulnerabilities (1 moderate, 3 high, 1 critical)` pada `cross-spawn`, `semver`, dan `effect` (dependensi transitif `prisma@7.10.1`). Paket `effect` memerlukan `npm audit fix --force` yang menurunkan `prisma` ke `6.12.0` (*breaking change*), sehingga ditunda/ditriase agar tidak merusak konfigurasi Prisma 7.

## 5. Autentikasi dan Log (A07, A09)

- **Kode Status Delapan Percobaan Login Gagal (`POST /api/auth/sign-in/email`):**
  - **Sebelum (tanpa `rateLimit` aktif di Better Auth):**
    `Percobaan 1..8: 401, 401, 401, 401, 401, 401, 401, 401`
  - **Sesudah (menambahkan `rateLimit: { enabled: true, window: 60, max: 5, customRules: { "/sign-in/email": { window: 60, max: 5 } } }` di [lib/auth.ts](../../lib/auth.ts)):**
    `Percobaan 1..5: 401`, `Percobaan 6..8: 429` (`Too Many Requests`).
- **Contoh Baris Log Kejadian Keamanan ([lib/log.ts](../../lib/log.ts)):**
  - `login_gagal` (dicatat dari [app/api/auth/[...all]/route.ts](../../app/api/auth/%5B...all%5D/route.ts)):
    ```json
    {"waktu":"2026-12-20T14:15:24.023Z","kejadian":"login_gagal","rute":"/api/auth/sign-in/email","status":401,"email":"ani@contoh.test"}
    ```
  - `akses_ditolak` (dicatat dari `PATCH /api/v1/reports/[registrationNumber]`):
    ```json
    {"waktu":"2026-12-20T14:17:10.523Z","kejadian":"akses_ditolak","userId":"8iKnog4yofezjtoB4lX22p4wi88EmhIO","registrationNumber":"SRK-ANI-2026-001","rute":"PATCH /api/v1/reports/[registrationNumber]"}
    ```
  - **Data yang Sengaja Tidak Dicatat:** kata sandi (*plaintext* maupun *hash*), cookie sesi (`better-auth.session_token`), token autentikasi, serta NIK/data sensitif pelapor dan almarhum.

## 6. Ringkasan Risiko

Ringkasan lengkap kontrol dan risiko untuk enam kategori OWASP (A01, A02, A03, A05, A07, A09) serta daftar risiko yang belum ditutup (HSTS pada HTTP lokal, CSP `'unsafe-inline'`, triase `npm audit` pada `surkem/backend`, dan rate limiter *in-memory*) didokumentasikan pada tabel di [docs/keamanan.md](../keamanan.md#ringkasan-risiko-dan-kontrol-modul-11).

## 7. Catatan Pemanfaatan AI

- **Alat yang Digunakan:** Antigravity (asisten pengkodean berbasis AI).
- **Perintah Utama:** Persiapan lingkungan praktikum (`praktikum/modul-11`, `.gitignore`, akun sintetis), reproduksi serta mitigasi IDOR (`PATCH /api/v1/reports/[registrationNumber]`), SQL Injection (`GET /api/v1/reports?q=`), Stored XSS (`/dashboard/[id]`), penambahan security headers (`next.config.mjs`), rate limiting & logging (`lib/auth.ts`, `lib/log.ts`), serta penyusunan dokumen teknis ini.
- **Bagian yang Digunakan:** Pembuatan skrip uji regresi [tests/api/report-idor.test.ts](../../tests/api/report-idor.test.ts), skrip pemeriksaan header [scripts/cek-header.mjs](../../scripts/cek-header.mjs), modul log [lib/log.ts](../../lib/log.ts), serta pembaruan kontrol di Route Handler, DAL, `next.config.mjs`, dan dokumentasi.
- **Cara Memverifikasi:** Seluruh hasil diverifikasi langsung melalui eksekusi lokal: uji `curl.exe` terhadap endpoint autentikasi dan laporan (disimpan di `docs/bukti/`), `npx vitest run tests/api/report-idor.test.ts` (`3 passed`), pemeriksaan browser langsung untuk dialog dan teks Stored XSS, `node scripts/cek-header.mjs`, `npm audit`, `git grep`, serta inspeksi log server secara langsung.
