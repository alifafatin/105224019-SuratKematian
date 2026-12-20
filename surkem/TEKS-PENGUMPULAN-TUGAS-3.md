# Teks Pengumpulan Tugas 3 (Pemweb, Kriptografi, & Keamanan Siber)

Repository GitHub: `https://github.com/alifafatin/105224019-SuratKematian`

---

## 1. Pemweb — Tugas 3 / Milestone 3 (`v0.3`)

```text
Tautan Repository GitHub : https://github.com/alifafatin/105224019-SuratKematian
Tag Rilis                : v0.3

Penunjuk Berkas Utama:
- README Produk          : surkem/README.md
- Dokumentasi OpenAPI    : surkem/docs/api/openapi.yaml
- Dokumentasi Keamanan   : surkem/docs/keamanan.md
- Route Handlers API v1  : surkem/app/api/v1/
- Integrasi Eksternal    : surkem/lib/eksternal/cuaca.ts
- Pengujian Otomatis     : surkem/tests/ (8 file uji, 34 skenario lulus)
```

---

## 2. Kriptografi — Tugas 3 (`v0.3`)

```text
Tautan Repository GitHub : https://github.com/alifafatin/105224019-SuratKematian
Tag Rilis                : v0.3

Bagian A (Integrasi Kunci Publik Ed25519 ke Alur Utama):
- Implementasi           : surkem/kripto/Tugas 3/src/ed25519-alur-utama.ts
- Peran Kunci & Alur Data: surkem/kripto/Tugas 3/README.md
- Uji Alur Utama         : surkem/kripto/Tugas 3/tests/bagian-a-ed25519.test.ts (6 skenario lulus)

Bagian B (Brankas Enkripsi Hibrida & Manajemen Kunci X25519):
- Manajemen Kunci        : surkem/kripto/Tugas 3/src/manajemen-kunci.ts
- Enkripsi Dokumen       : surkem/kripto/Tugas 3/src/enkripsi-dokumen.ts
- Keputusan Desain       : surkem/kripto/Tugas 3/KEPUTUSAN.md
- Uji Fitur              : surkem/kripto/Tugas 3/tests/bagian-b-fitur.test.ts (5 skenario lulus)
- Catatan AI             : surkem/kripto/Tugas 3/AI_LOG.md
```

---

## 3. Keamanan Komputasi dan Siber — Tugas 3 (`sec-0.3`)

*(Ganti `<HASH_COMMIT>` dengan output `git rev-parse HEAD` setelah melakukan commit.)*

```text
Tautan Repository GitHub : https://github.com/alifafatin/105224019-SuratKematian
Penanda (Tag)            : sec-0.3
Hash Commit              : <HASH_COMMIT>

Bagian A (Keamanan Jaringan, TLS, Secrets, Perlindungan Data & Pemulihan Backup):
- Dokumen & Analisis Risiko : surkem/keamanansiber/Tugas 3/bagian-a-jaringan-dan-data.md
- Skrip Uji Backup/Restore  : surkem/keamanansiber/Tugas 3/scripts/uji-backup-restore.mjs

Bagian B (Logging Terpusat, Deteksi Serangan, Analisis Alert & Incident Response):
- Dokumen Deteksi, Playbook IR & Simulasi : surkem/keamanansiber/Tugas 3/bagian-b-deteksi-dan-ir.md
- Engine Aturan Deteksi                   : surkem/keamanansiber/Tugas 3/src/deteksi-serangan.ts
- Uji Deteksi Serangan                    : surkem/keamanansiber/Tugas 3/tests/deteksi-insiden.test.ts (4 skenario lulus)
```
