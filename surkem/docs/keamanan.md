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
[docs/praktikum/modul-10.md](praktikum/modul-10.md).
