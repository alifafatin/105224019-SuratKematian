# Tugas 3 — Integrasi Kriptografi Kunci Publik dan Manajemen Kunci (WebSurkem)

Folder ini memisahkan implementasi dan pengujian **Tugas 3** secara mandiri tanpa mengubah struktur praktikum yang sudah ada.

## Penunjuk Berkas

- **Bagian A (Integrasi Kunci Publik ke Alur Utama — Ed25519):**
  - Implementasi: [src/ed25519-alur-utama.ts](src/ed25519-alur-utama.ts)
  - Uji alur utama (6 skenario: 4 positif, 2 negatif): [tests/bagian-a-ed25519.test.ts](tests/bagian-a-ed25519.test.ts)
- **Bagian B (Fitur Kriptografi & Pengelolaan Kunci — X25519 + HKDF-SHA256 + AES-256-GCM):**
  - Manajemen kunci (pembangkitan, pembungkusan `scrypt` + `AES-256-GCM`, rotasi, pencabutan): [src/manajemen-kunci.ts](src/manajemen-kunci.ts)
  - Enkripsi hibrida dokumen pengajuan warga: [src/enkripsi-dokumen.ts](src/enkripsi-dokumen.ts)
  - Keputusan desain & perbandingan alternatif: [KEPUTUSAN.md](KEPUTUSAN.md)
  - Uji fitur (5 skenario: 3 positif, 2 negatif): [tests/bagian-b-fitur.test.ts](tests/bagian-b-fitur.test.ts)
- **Catatan AI:** [AI_LOG.md](AI_LOG.md)

## A2 — Tabel Peran Kunci dan Alur Data

### Tabel Peran Kunci

| Kunci / Material | Algoritma | Pemegang / Lokasi | Tujuan & Masa Berlaku |
|---|---|---|---|
| Kunci Signing RT/RW | Ed25519 (SPKI / PKCS8) | Privat: perangkat/sesi Ketua RT/RW; Publik: registri `PetugasWilayah` | Menandatangani pengajuan tervalidasi (`ED25519_SIGNED`) agar tidak dapat dipalsukan |
| Kunci Signing Dukcapil | Ed25519 (SPKI / PKCS8) | Privat: layanan penandatangan `ADMIN` Dukcapil; Publik: verifikator publik `/unduh` | Menerbitkan akta kematian resmi (`CERTIFICATE_ISSUED`) setelah verifikasi tanda tangan RT/RW |
| Kunci Brankas Dukcapil | X25519 (SPKI / PKCS8) | Privat: dibungkus `scrypt` + `AES-256-GCM` di `BrankasKunciX25519`; Publik: tersedia untuk pengirim | Menerima dokumen pengajuan sensitif (KTP, KK, surat medis); mendukung status `ACTIVE`, `ROTATED`, `REVOKED` |
| Kunci Ephemeral Pengirim | X25519 (sekali pakai) | Dibangkitkan per dokumen di memori pengirim lalu dibuang | Menjamin *forward secrecy* per dokumen bersama ECDH + HKDF-SHA256 |
| DEK Dokumen | AES-256-GCM (256-bit) | Diturunkan via `hkdfSync("sha256", ...)` | Mengenkripsi isi dokumen dengan AAD (`registrationNumber\|namaDokumen\|keyId`) |

### Alur Data

1. **Bagian A (Alur Utama Verifikasi & Penerbitan Akta):**
   - Pelapor (`PENGGUNA`) mengajukan laporan -> status `AWAITING_RTRW_APPROVAL`.
   - `kanonisasiPayloadPengajuan()` menyusun JSON kanonik deterministik + hash SHA-256.
   - `tandatanganiVerifikasiRTRW()` menandatangani payload kanonik memakai kunci privat Ed25519 RT/RW -> `rtRwSignature` + status `ED25519_SIGNED`.
   - `verifikasiDanTerbitkanAktaDukcapil()` memverifikasi `rtRwSignature` terhadap kunci publik RT/RW tepercaya (bukan mempercayai input mentah); jika sah, menandatangani `dukcapilIssuance` dengan kunci privat Ed25519 Dukcapil -> status `CERTIFICATE_ISSUED`.
   - `verifikasiKeaslianAktaPublik()` memvalidasi kedua tanda tangan pada halaman cek publik.

2. **Bagian B (Brankas Dokumen Pengajuan & Siklus Hidup Kunci):**
   - `BrankasKunciX25519.bangkitkanKunci()` menghasilkan kunci X25519 `ACTIVE` dan membungkus kunci privatnya memakai `scrypt` + `AES-256-GCM`.
   - `enkripsiDokumenPengajuan()` membangkitkan kunci ephemeral X25519, menurunkan DEK via HKDF-SHA256 (`info` terikat `registrationNumber` & `keyId`), lalu mengenkripsi dokumen dengan `AES-256-GCM` + AAD.
   - `rotasiKunci()` mengubah kunci lama menjadi `ROTATED` (masih bisa mendekripsi arsip lama, ditolak untuk enkripsi baru) dan membuat kunci `ACTIVE` baru.
   - `cabutKunci()` mengubah status menjadi `REVOKED` sehingga seluruh enkripsi dan dekripsi dengan kunci tersebut langsung ditolak.

## Menjalankan Pengujian

Dari direktori `surkem/`:

```bash
npx vitest run --root "kripto/Tugas 3"
```
