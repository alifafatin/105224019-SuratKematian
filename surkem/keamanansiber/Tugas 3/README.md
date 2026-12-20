# Tugas 3 Keamanan Komputasi dan Siber (`sec-0.3`) — WebSurkem

Folder ini berisi artefak **Tugas 3** untuk mata kuliah Keamanan Komputasi dan Siber pada produk **WebSurkem**, dipisahkan agar tidak mengubah struktur praktikum yang sudah ada.

## Daftar Berkas Utama

- **Bagian A — Keamanan Jaringan, TLS, Secrets, Perlindungan Data, dan Pemulihan Backup:**
  - Dokumen utama & analisis risiko sebelum–sesudah: [bagian-a-jaringan-dan-data.md](bagian-a-jaringan-dan-data.md)
  - Skrip uji backup & pemulihan database: [scripts/uji-backup-restore.mjs](scripts/uji-backup-restore.mjs)
- **Bagian B — Logging Terpusat, Deteksi Serangan, Analisis Alert, dan Incident Response:**
  - Dokumen deteksi, analisis True/False Positive, Playbook IR, & simulasi insiden: [bagian-b-deteksi-dan-ir.md](bagian-b-deteksi-dan-ir.md)
  - Engine korelasi & aturan deteksi: [src/deteksi-serangan.ts](src/deteksi-serangan.ts)
  - Uji otomatis 3 skenario serangan + False Positive: [tests/deteksi-insiden.test.ts](tests/deteksi-insiden.test.ts)

## Perintah Verifikasi & Demonstrasi

```bash
# 1. Uji pemulihan backup (mencatat waktu backup & restore riil)
node "keamanansiber/Tugas 3/scripts/uji-backup-restore.mjs"

# 2. Uji aturan deteksi 3 skenario serangan + analisis False Positive
npx vitest run --root "keamanansiber/Tugas 3"
```
