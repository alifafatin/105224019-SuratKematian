# AI_LOG.md — Catatan Pemanfaatan AI (Tugas 3)

- **Alat yang Digunakan:** Antigravity (asisten pengkodean berbasis AI).
- **Tujuan:** Membantu merancang dan mengimplementasikan modul kriptografi Tugas 3 (Bagian A: tanda tangan digital Ed25519 pada alur verifikasi RT/RW dan penerbitan akta Dukcapil; Bagian B: brankas enkripsi hibrida X25519 + HKDF-SHA256 + AES-256-GCM serta manajemen siklus hidup kunci) dalam folder terpisah `kripto/Tugas 3/` tanpa mengubah struktur praktikum yang sudah ada.
- **Ringkasan Perintah:**
  - Meminta pembuatan modul Bagian A (`ed25519-alur-utama.ts`) dan 6 skenario uji positif/negatif.
  - Meminta pembuatan modul Bagian B (`manajemen-kunci.ts`, `enkripsi-dokumen.ts`), dokumen keputusan desain (`KEPUTUSAN.md`), serta 5 skenario uji positif/negatif.
- **Bagian yang Dipakai atau Diubah:**
  - Seluruh berkas di bawah `surkem/kripto/Tugas 3/` (`src/`, `tests/`, `README.md`, `KEPUTUSAN.md`, `AI_LOG.md`), disesuaikan dengan domain model `DeathReport` dan alur `AWAITING_RTRW_APPROVAL -> ED25519_SIGNED -> CERTIFICATE_ISSUED` pada WebSurkem.
- **Cara Memeriksa:**
  - Meninjau langsung seluruh implementasi `node:crypto` untuk memastikan tidak ada algoritma buatan sendiri dan tidak ada kunci privat/passphrase nyata di repositori.
  - Menjalankan `npx vitest run --root "kripto/Tugas 3"` dan memverifikasi seluruh skenario uji (6 skenario Bagian A + 5 skenario Bagian B = 11 uji) lulus 100%.
