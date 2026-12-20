# Otorisasi WebSurkem

## Prinsip

- Better Auth adalah sumber sesi untuk akses data terlindungi. Login demo yang
  menyimpan sesi di localStorage tidak memberikan akses ke Route Handler,
  Server Action, atau halaman server yang dilindungi.
- Role pendaftaran selalu `PENGGUNA`. Promosi ke `RTRW`/`ADMIN` dilakukan secara
  manual dan tidak berasal dari input pengguna.
- Pemilik pengajuan berasal dari sesi server. Akses petugas RT/RW dibatasi oleh
  data wilayah pada `PetugasWilayah`, bukan JSON `assignedRTRW` dari laporan.
- Permintaan tanpa sesi menerima 401; role yang tidak berhak menerima 403;
  record di luar cakupan pemilik/wilayah menerima 404.
- `proxy.ts` hanya pemeriksaan optimistis cookie. Otorisasi sesungguhnya tetap
  dijalankan di DAL, Route Handler, Server Action, dan query yang membatasi data.

## Matriks Akses

| Resource/aksi | Tamu | PENGGUNA (warga) | RTRW | ADMIN (Dukcapil) |
|---|---:|---:|---:|---:|
| Cek status publik: nomor, tanggal, status | Ya | Ya | Ya | Ya |
| Membuat pengajuan | 401 | Ya | 403 | 403 |
| Membaca daftar/detail laporan | 401 | Milik sendiri | Wilayah tugas | Semua |
| Memverifikasi laporan RT/RW | 401 | 403 | Wilayah tugas | 403 |
| Menerbitkan akta | 401 | 403 | 403 | Pengajuan yang siap |
| Menghapus laporan | 401 | Milik sendiri | 403 | Semua |
| Melihat daftar akun | 401 | 403 | 403 | Ya |

Halaman publik `/unduh` hanya memuat `registrationNumber`, `status`, dan tanggal
pengajuan. NIK, kontak, alamat, serta rincian identitas tidak dipilih oleh query
halaman publik. Akses data lengkap tetap melalui jalur autentikasi dan cakupan
server.

## Titik Penegakan

- `lib/dal.ts`: mengambil sesi Better Auth di server dan menormalkan role.
- `lib/otorisasi.ts`: matriks izin untuk `PENGGUNA`, `RTRW`, dan `ADMIN`.
- `lib/layanan/death-report.ts`: query laporan dengan filter pemilik/wilayah dan
  operasi database yang dipakai Server Action/halaman.
- `app/api/v1/reports/**`: API laporan yang memeriksa autentikasi, role, cakupan,
  dan transisi status.
- `app/api/v1/pengguna/route.ts`: hanya ADMIN dapat melihat DTO akun.
- `app/api/auth/[...all]/route.ts`: endpoint Better Auth.
- `proxy.ts`: redirect optimistis untuk cookie yang tidak ada; bukan batas
  keamanan dan tidak memutuskan role.
- `backend/server.js`: router laporan Express lama tidak dipasang agar tidak
  melewati kontrol Better Auth. Router lama tidak boleh dipasang kembali tanpa
  menerapkan kontrol akses yang setara.

## Pengujian

Vitest menguji cookie sesi palsu, pendaftaran dengan `role=ADMIN`, pengabaian
`pemilikId` dari klien, penolakan tamu, pemisahan laporan antar pemilik,
cakupan wilayah RTRW, dan izin ADMIN. Perintah dan hasil lengkap praktikum ada di
[docs/praktikum/modul-10.md](praktikum/modul-10.md) dan
[docs/praktikum/modul-11.md](praktikum/modul-11.md).

## Ringkasan Risiko dan Kontrol (Modul 11)

| Kategori OWASP | Risiko | Kontrol yang Diterapkan | Status |
|---|---|---|---|
| A01 Broken Access Control | IDOR pada `PATCH /api/v1/reports/[registrationNumber]` | Validasi Zod `z.strictObject`, `cakupanDataPengajuan`, `updateMany` dengan `pemilikId` / wilayah, serta `404` + `catatKejadian("akses_ditolak")` jika `count === 0` | Ditutup |
| A02 Security Misconfiguration | Ketiadaan security headers (`CSP`, `X-Frame-Options`, dll.) | Header keamanan HTTP (`Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`) di `next.config.mjs` | Ditutup |
| A03 Software Supply Chain Failures | Kerentanan dependensi (`cross-spawn`, `minimatch`, `semver`, `effect`) | `npm audit fix` pada `surkem` (`0 vulnerabilities`); triase `effect` pada `prisma` di `surkem/backend` | Sebagian (triase backend) |
| A05 Injection | SQL Injection via `$queryRawUnsafe` & Stored XSS via `dangerouslySetInnerHTML` | Query builder Prisma `findMany` (`contains`, `insensitive`, `take: 50`) + Zod `max(50)`, serta rendering teks React standar | Ditutup |
| A07 Authentication Failures | Brute-force endpoint `/api/auth/sign-in/email` | Rate limiting Better Auth (`window: 60`, `max: 5` pada `/sign-in/email`) mengembalikan `429` mulai percobaan ke-6 | Ditutup |
| A09 Security Logging & Monitoring Failures | Percobaan login gagal dan akses ditolak tidak tercatat terstruktur | `catatKejadian("login_gagal", ...)` dan `catatKejadian("akses_ditolak", ...)` ke log JSON tanpa mencatat password/token/cookie | Ditutup |

### Risiko yang Belum Ditutup

- **HSTS (`Strict-Transport-Security`):** belum aktif pada `localhost` karena server pengembangan berjalan di HTTP lokal; wajib diaktifkan pada reverse proxy/deployment HTTPS production.
- **CSP `'unsafe-inline'`:** `script-src` masih menggunakan `'unsafe-inline'` untuk kompatibilitas hidrasi Next.js App Router; peningkatan ke CSP berbasis *nonce* per-request belum diterapkan.
- **Temuan `npm audit` pada `surkem/backend`:** paket `effect` (dependensi transitif `prisma@7.10.1`) dan `cross-spawn`/`semver` di `surkem/backend` belum diperbaiki agar tidak memicu *downgrade* breaking ke `prisma@6.12.0`.
- **Rate limit in-memory:** pembatasan laju Better Auth saat ini bersifat *in-memory* untuk satu instance; pada deployment multi-instance perlu penyimpanan bersama (misalnya Redis atau database).
