# Praktikum Modul 10 - Autentikasi dan Otorisasi WebSurkem

Nama/NIM: isi oleh mahasiswa  
Repositori: https://github.com/alifafatin/PraktikumPAW
Stack autentikasi: Better Auth 1.7.30, Next.js 16, Prisma 7, PostgreSQL

## 1. Rancangan Autentikasi

- Pendaftaran dan masuk memakai email serta kata sandi melalui Better Auth.
- Kata sandi dibatasi 8-128 karakter. Better Auth memakai `scrypt` sebagai
  algoritma hashing default pada runtime Node.js; hash disimpan oleh Better Auth,
  bukan oleh form atau localStorage.
- Sesi disimpan di database. Default masa berlaku sesi Better Auth adalah 7 hari.
  Cookie sesi default bernama `better-auth.session_token` pada HTTP lokal, dengan
  `HttpOnly`, `SameSite=Lax`, dan `Path=/`; atribut `Secure` aktif pada deployment
  HTTPS/production.
- Pendaftaran menetapkan role `PENGGUNA`. Field role Better Auth menggunakan
  `input: false`, dan skema Zod form hanya menerima nama, email, serta kata sandi.
- `ADMIN` ditetapkan secara manual dengan
  `npx tsx prisma/jadikan-admin.ts <email>`. `RTRW` ditetapkan bersama data
  wilayah tepercaya melalui `npx tsx prisma/jadikan-petugas-rtrw.ts <email> <rt> <rw> <kelurahan> <kecamatan> <kota>`.

## 2. Peran dan Matriks Akses

Pemetaan peran Surkem:

- `PENGGUNA`: warga/pelapor.
- `RTRW`: petugas RT/RW yang wilayah tugasnya ditetapkan di `PetugasWilayah`.
- `ADMIN`: petugas Dukcapil.

| Resource/aksi | Tamu | PENGGUNA | RTRW | ADMIN |
|---|---:|---:|---:|---:|
| Cek status publik (nomor, tanggal, status saja) | Ya | Ya | Ya | Ya |
| Buat pengajuan | 401 | Ya | 403 | 403 |
| Baca pengajuan melalui API/dasbor | 401 | Milik sendiri | Wilayah tugas | Semua |
| Verifikasi RT/RW | 401 | 403 | Wilayah tugas | 403 |
| Terbitkan akta Dukcapil | 401 | 403 | 403 | Pengajuan yang siap |
| Hapus pengajuan | 401 | Milik sendiri | 403 | Semua |
| Daftar akun | 401 | 403 | 403 | Ya |

Penolakan tanpa sesi menggunakan HTTP 401. Role yang tidak berhak menggunakan
HTTP 403. Pengajuan di luar kepemilikan atau wilayah pengguna dikembalikan
sebagai 404 untuk menghindari pengungkapan keberadaan record.

Matriks yang sama dicatat di [docs/keamanan.md](../keamanan.md).

## 3. Penegakan di Server

- `lib/dal.ts` memvalidasi sesi dari Better Auth di server. `proxy.ts` hanya
  memeriksa keberadaan cookie secara optimistis; cookie palsu tidak memberi
  akses karena halaman, Server Action, dan Route Handler tetap memanggil DAL.
- `/dasbor`, `/dashboard`, `/dashboard/[id]`, dan `/pengajuan` memeriksa sesi
  server. Rute dashboard detail membatasi record dengan pemilik atau wilayah.
- `saveDeathReport`, `updateDeathReport`, `deleteDeathReport`, dan
  `loadDeathReports` mengulang pemeriksaan sesi, izin, status transisi, serta
  cakupan data di server.
- `/api/v1/reports` dan `/api/v1/reports/[registrationNumber]` memeriksa sesi,
  role, pemilik/wilayah, dan transisi status. `pemilikId` selalu berasal dari
  sesi; nilai kiriman klien tidak dipercaya.
- `/api/v1/reports/[registrationNumber]/reporter-profile` dan
  `/api/v1/pengguna` juga dilindungi sesi dan cakupan/role.
- `/api/auth/[...all]` menangani endpoint Better Auth.
- Katalog `/unduh` tetap publik, tetapi query Prisma hanya mengambil nomor
  registrasi, status, dan tanggal pengajuan. API laporan Express lama tidak lagi
  dipasang oleh `backend/server.js`; jangan memasang kembali router lama tanpa
  autentikasi dan otorisasi setara.

## 4. Bukti Uji Akses dan Injeksi

Perintah dari direktori `surkem`:

```text
npm run test:run
Test Files  7 passed (7)
Tests       31 passed (31)

npm run lint
berhasil

npx tsc --noEmit
berhasil
```

Suite backend (`npm test` dari `surkem/backend`) juga lulus, 30/30.

Kasus otorisasi yang diuji:

| Skenario | Hasil |
|---|---:|
| Tamu meminta koleksi laporan | 401 |
| Cookie sesi palsu tanpa sesi DB | ditolak oleh DAL |
| Warga membaca laporan miliknya | 200 |
| Warga membaca/menghapus laporan akun lain | 404 |
| RTRW tanpa wilayah tugas | 403 |
| RTRW membaca pengajuan wilayahnya | 200 |
| RTRW membaca pengajuan wilayah lain | 404 |
| Warga meminta daftar pengguna | 403 |
| ADMIN meminta daftar pengguna | 200 |
| Form pendaftaran mengirim `role=ADMIN` | role tidak diteruskan ke Better Auth |
| Pengajuan mengirim `pemilikId`/`role` palsu | pemilik tersimpan tetap ID sesi warga |
| Respons publik katalog | hanya nomor, tanggal, dan status |

Uji regresi kepemilikan tersedia dalam
`tests/api/death-reports-id.test.ts`; kasus lintas akun harus gagal jika filter
pemilik dilepas. Penghapusan filter tidak dijalankan pada working tree karena
akan mengubah kode aktif. Pengujian menggunakan database `produk_test`.

Migrasi dev dan test sudah sinkron; `npx prisma validate` dan
`npx prisma generate` berhasil. Uji curl dengan sesi autentikasi nyata belum
dilakukan; respons 401/403/200 dibuktikan melalui pengujian Route Handler.

## 5. Keputusan Teknis

- Better Auth dipilih karena integrasinya dengan Next.js App Router, Prisma, dan
  `nextCookies()` sesuai proyek. Autentikasi lama Express/localStorage tetap
  hanya untuk demonstrasi UI dan tidak dianggap sebagai sesi untuk akses data
  terlindungi.
- Pendaftaran publik tidak dapat memilih role. Promosi role dilakukan lewat
  skrip administrasi.
- Status publik mempertahankan fungsi cek pengajuan tetapi tidak lagi
  menampilkan NIK, kontak, alamat, identitas pelapor, atau identitas almarhum.
- 404 dipakai untuk record di luar cakupan pemilik/wilayah agar API tidak
  membocorkan apakah nomor registrasi tersebut ada.

## 6. Kendala dan Penyelesaian

- CLI Prisma perlu dijalankan dari `surkem/backend`. Prisma Client digenerate
  eksplisit sesuai kebutuhan Prisma 7.
- Pemeriksaan tes menemukan tabel `PetugasWilayah` belum tercakup dalam migration
  SQL meskipun schema dan migration status sebelumnya tampak sinkron. Migration
  `20261213122537_wilayah_petugas_rtrw` dibuat dan diterapkan ke dev serta test.
- Next.js 16 dengan `cacheComponents` menolak export `runtime = 'nodejs'` pada
  Route Handler. Export redundan dihapus (runtime default tetap Node.js), dan
  halaman berdata dinamis memakai batas request-time agar tidak dirender sebagai
  halaman instan tanpa sesi.

## 7. Catatan Pemanfaatan AI

Copilot digunakan untuk meninjau struktur Surkem, menyesuaikan role dengan
proses warga/RT-RW/Dukcapil, mengimplementasikan autentikasi serta otorisasi,
menambah migrasi dan tes, dan menyusun dokumentasi. Hasil diverifikasi dengan
Vitest, tes Node backend, ESLint, TypeScript, validasi/migrasi Prisma, dan
pemeriksaan jalur akses data.
