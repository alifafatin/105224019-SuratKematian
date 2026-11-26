# Dokumen Teknis Modul 7 — Debugging dan Telaah Kode

Nama/NIM: Alifa Fatin Ramadhani / 105224019

Repositori: https://github.com/alifafatin/PraktikumPAW

Pull request: -

## 1. Lingkungan dan Konfigurasi Debugger
- Node.js: v22.14.0
- Next.js dan Zod: next@16.4.0, zod@4.6.7
- Prisma: prisma@7.10.1, @prisma/client@7.10.1
- Peramban: Google Chrome - Versi 158.0.8127.88 (Build Resmi) (64 bit)
- Hash Commit Awal: 82d7d70
- Branch: praktikum/modul-07

### Isi `.vscode/launch.json`

File ini berada di folder aplikasi `surkem/.vscode/launch.json`. Konfigurasi
server-side menjalankan `npm run dev` dengan inspector Node.js aktif. Buka file
tersebut di VS Code untuk menampilkan isi lengkapnya sebagai bukti.

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Next.js: debug server-side",
      "type": "node-terminal",
      "request": "launch",
      "command": "npm run dev -- --inspect"
    },
    {
      "name": "Next.js: debug client-side",
      "type": "chrome",
      "request": "launch",
      "url": "http://localhost:3000"
    },
    {
      "name": "Next.js: debug full stack",
      "type": "node",
      "request": "launch",
      "program": "${workspaceFolder}/node_modules/next/dist/bin/next",
      "runtimeArgs": ["--inspect"],
      "skipFiles": ["<node_internals>/**"],
      "serverReadyAction": {
        "action": "debugWithChrome",
        "killOnServerStop": true,
        "pattern": "- Local:.+(https?://.+)",
        "uriFormat": "%s",
        "webRoot": "${workspaceFolder}"
      }
    }
  ]
}
```

### Konfigurasi log Prisma

Backend mengaktifkan log query saat development dan hanya log error saat
production. Query dicatat bersama durasinya tanpa mencatat parameter query.
Konfigurasi ada di `backend/src/config/prisma.js`:

```js
const isProduction = process.env.NODE_ENV === 'production';
const prisma = new PrismaClient({
  adapter,
  log: isProduction
    ? [{ emit: 'stdout', level: 'error' }]
    : [
        { emit: 'event', level: 'query' },
        { emit: 'stdout', level: 'info' },
        { emit: 'stdout', level: 'warn' },
        { emit: 'stdout', level: 'error' },
      ],
});

if (!isProduction) {
  prisma.$on('query', (event) => {
    console.log(`[Prisma Query] ${event.duration}ms: ${event.query}`);
  });
}
```

#
## 2. Daftar Galat

| No | Issue | Gejala | Lapisan | Akar penyebab | Commit perbaikan |
|----|-------|--------|---------|---------------|------------------|
| 1 | Belum dibuat | Login warga menampilkan pesan layanan tidak tersedia saat backend tidak berjalan | Konfigurasi startup/Next.js | `npm run dev` sebelumnya hanya menjalankan Next.js, bukan backend yang dibutuhkan login | Belum di-commit |
| 2 | Belum dibuat | Penghapusan profil warga gagal dan UI menampilkan “Profil warga gagal dihapus.” | Rate limiter API dan Server Action | GET/POST/PATCH/DELETE berbagi batas 5 permintaan per 15 menit; DELETE dapat terkena 429 yang sebelumnya ditampilkan sebagai galat umum | Belum di-commit |
| 3 | Belum dibuat | Pengajuan berhasil disimpan tetapi tidak muncul di Katalog Akta | UX/katalog | Katalog hanya menampilkan `CERTIFICATE_ISSUED`, sedangkan pengajuan baru berstatus `AWAITING_RTRW_APPROVAL`; tautan tanda terima belum menjelaskan perbedaan ini | Belum di-commit |
| 4 | Belum dibuat | Katalog memunculkan Runtime TypeError `fetch failed` | Startup Next.js/backend | Script lama menjalankan Next.js sebelum memastikan backend siap merespons | Belum di-commit |



## 3. Catatan Penelusuran (satu subbagian per galat, minimal tiga)

Buat satu subbagian untuk setiap galat nyata yang ditemukan. Salin langkah
reproduksi dari issue GitHub. Gunakan format berikut, lalu hapus petunjuk dalam
kurung setelah data aktual tersedia:

### Galat 1 — Backend tidak berjalan saat login warga

- **Lingkungan dan data awal:** Windows; jalankan aplikasi dari folder `surkem`.
  Gunakan data profil sintetis, bukan data pribadi.
- **Langkah reproduksi sebelum perbaikan:**
  1. Pastikan backend tidak berjalan.
  2. Jalankan `npm run dev` dengan konfigurasi lama yang hanya menjalankan Next.js.
  3. Buka halaman login warga, isi formulir, lalu kirim.
- **Hasil yang diharapkan:** Backend tersedia dan login dapat menyimpan profil warga.
- **Hasil aktual dan frekuensi:** Pengguna melaporkan pesan layanan tidak tersedia.
  Frekuensi belum dicatat.
- **Bukti sebelum perbaikan:** Belum ada screenshot/log yang disimpan.
  Jangan mengklaim bukti yang belum diambil.
- **Akar penyebab:** `npm run dev` lama hanya menjalankan Next.js. Saat backend
  tidak tersedia, request dari Server Action gagal dan menghasilkan pesan tersebut.
- **Perbaikan:** `npm run dev` sekarang menjalankan backend dan Next.js
  bersamaan melalui `scripts/dev.js`.
- **Bukti sesudah perbaikan:** Belum diuji ulang melalui formulir. Jalankan
  `npm run dev`, coba login dengan data sintetis, lalu catat hasil dan ambil
  screenshot. Jika gagal, simpan pesan di terminal Next.js.

### Galat 2 — Penghapusan profil warga gagal

- **Lingkungan dan data awal:** Windows; halaman **Kelola Profil Warga**.
  Gunakan profil sintetis dan samarkan nama serta nomor telepon pada bukti.
- **Langkah reproduksi:** Masuk sebagai warga, buka **Kelola Profil**, pilih
  **Hapus Profil**, lalu konfirmasi. Pada konfigurasi lama, lima permintaan
  profil lain dari alamat yang sama dapat menghabiskan batas bersama sebelum
  DELETE dilakukan.
- **Hasil yang diharapkan:** Penghapusan tidak terhambat oleh permintaan baca
  profil; jika batas khusus DELETE tercapai, UI menampilkan pesan pembatasan
  percobaan yang jelas.
- **Hasil aktual dan frekuensi:** Tangkapan layar menunjukkan “Profil warga
  gagal dihapus.” Screenshot tidak menyertakan status HTTP; jumlah percobaan
  keseluruhan belum dicatat.
- **Bukti sebelum perbaikan:** Tangkapan layar dari pengguna. Simpan salinan
  yang sudah menyamarkan data pribadi di `docs/praktikum/` sebelum
  mencantumkannya sebagai berkas bukti.
- **Akar penyebab:** Backend memakai limiter 5 permintaan per 15 menit yang
  sama untuk GET, POST, PATCH, dan DELETE. Jika batas itu habis, API mengirim
  HTTP 429; Server Action sebelumnya memetakan semua respons non-sukses menjadi
  “Profil warga gagal dihapus.”
- **Perbaikan:** `backend/src/routes/warga.js` kini memakai limiter terpisah
  untuk DELETE, dan `app/profil-warga/actions.ts` menampilkan pesan khusus
  saat menerima HTTP 429.
- **Bukti sesudah perbaikan:** Uji aman dengan lima GET untuk nomor sintetis
  yang tidak terdaftar menghasilkan 404; DELETE ke nomor yang sama juga
  menghasilkan 404, bukan 429. Ini memverifikasi pemisahan limiter, bukan
  penghapusan profil yang benar-benar ada. Uji ulang penghapusan profil
  sintetis masih diperlukan.

### Galat 3 — Pengajuan belum terbit tidak muncul di Katalog Akta

- **Lingkungan dan data awal:** Windows; gunakan data pengajuan sintetis dan
  jangan menampilkan NIK atau data pribadi pada bukti.
- **Langkah reproduksi:** Isi dan kirim pengajuan yang valid; setelah tanda
  terima menyatakan berhasil, pilih **Buka Katalog Surat**.
- **Hasil yang diharapkan:** Tanda terima menjelaskan bahwa pengajuan tersimpan
  tetapi belum tampil karena masih menunggu verifikasi; nomor registrasi tetap
  dapat disimpan sebagai referensi.
- **Hasil aktual dan frekuensi:** Pengguna melaporkan katalog menampilkan
  `Total Terdaftar: 0 Dokumen`. Screenshot menunjukkan halaman katalog kosong;
  frekuensi belum dicatat.
- **Bukti sebelum perbaikan:** Screenshot katalog yang diberikan pengguna.
- **Akar penyebab:** `getDaftarSurat()` memang hanya memasukkan status
  `CERTIFICATE_ISSUED`. Pengajuan baru disimpan dengan status awal
  `AWAITING_RTRW_APPROVAL`, tetapi tautan **Buka Katalog Surat** tidak
  menjelaskan bahwa pengajuan yang masih diproses tidak akan tampil.
- **Perbaikan:** Tanda terima sekarang menjelaskan status dan alasan pengajuan
  belum muncul. Katalog juga menyebut dengan jelas bahwa isinya hanya akta yang
  sudah diterbitkan. Pengajuan yang belum terbit tidak ditampilkan ke publik.
- **Bukti sesudah perbaikan:** ESLint lulus dan halaman katalog merespons HTTP
  200 dengan teks penjelasan baru. Periksa tampilan di browser setelah memulai
  ulang aplikasi; gunakan data sintetis.

### Galat 4 — Katalog gagal dimuat saat backend belum siap

- **Lingkungan dan data awal:** Windows; jalankan Next.js dan backend Surkem
  melalui `npm run dev`.
- **Langkah reproduksi:** Jalankan aplikasi saat backend belum siap, lalu buka
  `/unduh` sebelum API dapat menerima permintaan.
- **Hasil yang diharapkan:** Next.js menunggu backend siap sebelum melayani
  halaman; jika layanan gagal kemudian, halaman menampilkan pesan yang dapat
  dipahami dan tombol coba lagi.
- **Hasil aktual dan frekuensi:** Pengguna melaporkan `Runtime TypeError:
  fetch failed` pada pemuatan katalog. Frekuensi belum dicatat.
- **Bukti sebelum perbaikan:** Tangkapan layar/log error yang diberikan
  pengguna; status backend pada saat kejadian belum tercatat.
- **Akar penyebab:** `scripts/dev.js` sebelumnya memulai backend dan Next.js
  bersamaan tanpa pemeriksaan kesiapan. `lib/data.ts` melempar error jaringan
  saat fetch daftar laporan gagal.
- **Perbaikan:** Script pengembangan sekarang menunggu endpoint health backend
  sebelum menjalankan Next.js. Segmen katalog memiliki `error.tsx` untuk
  menampilkan pesan dan opsi coba lagi.
- **Bukti sesudah perbaikan:** ESLint dan pemeriksaan sintaks `scripts/dev.js`
  lulus; endpoint health backend dan halaman `/unduh` masing-masing merespons
  HTTP 200. Gangguan backend sengaja tidak dipicu pada layanan yang sedang
  dipakai.

Ambil screenshot dengan `Win + Shift + S` dan simpan di
`surkem/docs/praktikum/`. Beri nama terurut, misalnya `image-36.png` untuk
debugger, `image-37.png` untuk bukti sebelum perbaikan, dan `image-38.png` untuk
bukti sesudah perbaikan. Tambahkan tautan Markdown pada subbagian terkait.

## 4. Keputusan Teknis

- **Konversi boolean:** `z.stringbool()` cocok bila formulir mengirim teks
  `"true"`/`"false"`. Jangan mengubah skema aplikasi kecuali ada input boolean
  berbentuk string yang memang perlu divalidasi. `Boolean("false")` bernilai
  `true`, sehingga `z.coerce.boolean()` tidak cocok untuk kasus tersebut.
- **Penghapusan data berelasi:** pada proyek ini relasi
  `WargaProfile`–`DeathReport` menggunakan `onDelete: SetNull`. Artinya, saat
  profil dihapus, pengajuan tetap ada dan foreign key profil menjadi `NULL`.
  Jangan menerapkan aturan hapus ulasan/item dari PDF pada relasi ini.
- **Nilai turunan React:** hitung nilai yang bisa langsung diperoleh dari state
  saat render. Gunakan `useEffect` untuk efek samping seperti memuat data atau
  menyinkronkan dengan browser, bukan untuk menyalin nilai turunan ke state.
- **Penanganan error:** validasi dan kegagalan request yang bisa dipahami
  pengguna ditangani pada form/client/API dengan pesan yang sesuai. `error.tsx`
  digunakan untuk error render yang tidak tertangani pada segmen App Router.
  Jangan menelan error tak terduga. Jika memakai `redirect()` Next.js, jangan
  menangkap sinyal redirect di `catch`.


## 5. Telaah Kode Mandiri

Analisis berikut dilakukan pada kode proyek sendiri; ini bukan review PR
pasangan. Tidak ada komentar PR atau keputusan **Approve/Request changes** yang
dikirim.

| Area kode | Temuan | Dampak | Tindakan/analisis |
|-----------|--------|--------|-------------------|
| `scripts/dev.js` | Backend dan Next.js sebelumnya dimulai bersamaan tanpa menunggu endpoint health | Fetch katalog bisa berjalan sebelum API siap dan menghasilkan `fetch failed` | Tunggu backend sehat sebelum menjalankan Next.js |
| `lib/data.ts` dan `app/unduh/` | Kegagalan fetch daftar laporan tidak memiliki tampilan pemulihan khusus | Pengunjung melihat Runtime TypeError | Tambahkan `app/unduh/error.tsx` dengan pesan dan tombol coba lagi |
| `lib/data.ts` / Katalog Akta | Katalog hanya mengambil status `CERTIFICATE_ISSUED` | Pengajuan yang menunggu verifikasi tidak terlihat; pengguna dapat mengira data hilang | Perjelas teks tanda terima dan katalog; jangan tampilkan data pengajuan tertunda ke publik |
| `backend/src/routes/warga.js` | GET/POST/PATCH/DELETE berbagi limiter profil | Permintaan baca dapat menghabiskan batas sebelum penghapusan | Pisahkan limiter DELETE dan tampilkan pesan HTTP 429 secara spesifik |


## 6. Kendala dan Penyelesaian

Tulis kendala yang benar-benar dialami. Kendala awal yang perlu diperiksa:
branch publik PraktikumPAW yang tersedia adalah Modul 6, sementara contoh
`Item`/`Ulasan` pada PDF tidak ditemukan di proyek Surat Kematian. Solusi
penyesuaian adalah menguji alur profil/pengajuan yang ada dan mendokumentasikan
bug yang berhasil direproduksi. Jika dosen mewajibkan contoh Item/Ulasan,
gunakan starter Modul 7 yang diberikan dosen, bukan membuat temuan palsu pada
aplikasi Surat Kematian.


## 7. Catatan Pemanfaatan AI

Contoh catatan yang dapat disesuaikan:

> Saya menggunakan GitHub Copilot untuk membantu memahami instruksi Modul 7,
> menyusun langkah debugging, dan merapikan dokumentasi. Saya memeriksa kembali
> saran AI terhadap kode proyek, menjalankan pengujian sendiri, dan hanya
> mencatat hasil yang dapat saya reproduksi.

Sebutkan alat, perintah utama, bagian kode yang dibantu AI, perubahan yang
dilakukan sendiri, dan cara verifikasi. Hapus atau ubah contoh di atas agar
sesuai dengan pemakaian AI yang sebenarnya.
