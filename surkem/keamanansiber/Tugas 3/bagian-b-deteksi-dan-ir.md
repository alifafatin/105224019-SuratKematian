# Bagian B — Logging Terpusat, Deteksi Serangan, dan Incident Response

## 1. Security Logging Terpusat & Tiga Skenario Serangan

Seluruh kejadian keamanan dicatat dalam format JSON terstruktur dengan timestamp ISO-8601 UTC tersinkron melalui [lib/log.ts](../../lib/log.ts):

- **Skenario 1 — Brute-Force Login (`RULE-01: BRUTE_FORCE_LOGIN`, tingkat `HIGH`):**
  - **Pemicu:** >= 5 kejadian `login_gagal` dalam jendela 60 detik pada `POST /api/auth/sign-in/email`.
  - **Cara Pemicu Ulang (Demo):** kirim 8 kali `POST /api/auth/sign-in/email` dengan password salah -> percobaan 1–5 menghasilkan `401`, percobaan 6–8 menghasilkan `429` dan mencatat log `login_gagal`.
- **Skenario 2 — IDOR Probe Berulang (`RULE-02: IDOR_PROBE`, tingkat `HIGH`):**
  - **Pemicu:** >= 2 kejadian `akses_ditolak` oleh `userId` yang sama pada `PATCH /api/v1/reports/[registrationNumber]`.
  - **Cara Pemicu Ulang (Demo):** kirim `PATCH` menggunakan cookie Budi (`.lab/budi.txt`) ke laporan Ani `SRK-ANI-2026-001` sebanyak 2x -> mengembalikan `404` dan mencatat log `akses_ditolak`.
- **Skenario 3 — Percobaan SQL Injection (`RULE-03: SQLI_ATTEMPT`, tingkat `CRITICAL`):**
  - **Pemicu:** parameter pencarian `q` mengandung pola SQLi (`' OR 1=1`, `UNION SELECT`, `--`).
  - **Cara Pemicu Ulang (Demo):** kirim `GET /api/v1/reports?q=%' OR 1=1-- ` (ditangani aman dengan hasil `{"reports":[]}` oleh query builder Prisma dan memicu peringatan `RULE-03`).

## 2. Analisis Peringatan: True Positive vs False Positive & Penyetelan Aturan

Implementasi aturan berada di [src/deteksi-serangan.ts](src/deteksi-serangan.ts) dan diuji di [tests/deteksi-insiden.test.ts](tests/deteksi-insiden.test.ts):

| Skenario Log | Aturan | Klasifikasi | Penyetelan Aturan (*Tuning*) |
|---|---|---|---|
| 6x `login_gagal` dalam < 10 detik pada `ani@contoh.test` | `RULE-01` | **True Positive** | Ambang `>= 5` dalam `60 detik` selaras dengan rate limit Better Auth (`max: 5`) |
| 1x `login_gagal` diikuti `login_berhasil` dalam 8 detik pada `budi@contoh.test` | `RULE-01` | **False Positive** | Diabaikan oleh ambang `>= 5` sehingga pengguna yang salah ketik sekali tidak memicu blokir insiden |
| 2x `akses_ditolak` oleh `userId` Budi ke laporan Ani | `RULE-02` | **True Positive** | Ambang `>= 2` mencegah alarm tunggal akibat URL salah ketik, namun langsung menangkap *probing* |
| Parameter `q=%' OR 1=1-- ` pada `GET /api/v1/reports` | `RULE-03` | **True Positive** | Pola regex mendeteksi sintaks injeksi eksplisit dengan tingkat `CRITICAL` |

## 3. Playbook Incident Response

- **Peran Tim:**
  - *Incident Commander (IC):* mengoordinasikan eskalasi P1/P2 dan keputusan pemblokiran/pemulihan.
  - *Security Analyst:* memeriksa log JSON terpusat, memvalidasi True Positive vs False Positive.
  - *Backend/DB Operator:* mencabut sesi aktif di tabel `session`, merotasi kunci/secret, dan menjalankan pemulihan backup.
- **Decision Point:**
  - Jika `RULE-03 (CRITICAL)` atau `RULE-01/RULE-02` berulang dari aktor terautentikasi -> eskalasi ke **Penahanan (Containment)** dalam <= 5 menit.
- **Langkah Penahanan & Pemulihan:**
  1. Cabut sesi aktif aktor (`DELETE FROM session WHERE userId = ...`) dan nonaktifkan/rotasi kunci terdampak (`cabutKunci` / `rotasiKunci`).
  2. Verifikasi integritas data `DeathReport` terhadap checksum backup terbaru.
  3. Pulihkan data terdampak dari snapshot backup terverifikasi apabila terjadi perubahan tidak sah.
- **Target RTO & RPO:**
  - **RTO (Recovery Time Objective):** <= **15 menit**
  - **RPO (Recovery Point Objective):** <= **5 menit** (transaksi terisolasi) / snapshot terverifikasi.

## 4. Simulasi Insiden & Evaluasi Pascainsiden

- **Kronologi Simulasi (20 Desember 2026):**
  1. **Deteksi (`T+0s`):** Skenario `RULE-01` (6x `login_gagal`) dan `RULE-02` (2x `akses_ditolak`) dievaluasi oleh `evaluasiLogKeamanan()` -> menghasilkan peringatan `TRUE_POSITIVE`.
  2. **Penahanan (`T+2s`):** Better Auth mengembalikan `429 Too Many Requests` mulai percobaan ke-6, sementara endpoint `PATCH` mengembalikan `404` tanpa mengubah data milik Ani.
  3. **Pemulihan (`T+3s`):** Uji pemulihan backup ([uji-backup-restore.mjs](scripts/uji-backup-restore.mjs)) memulihkan record uji dalam **`93 ms`** dengan checksum SHA-256 terverifikasi.
- **Evaluasi Ketercapaian RTO/RPO:** Target **RTO (15 menit)** dan **RPO (5 menit)** tercapai jauh di bawah batas pada simulasi lokal (`< 1 detik` pemulihan record).
- **Perbaikan Konkret Pascainsiden:** Menambahkan logging `pencarian_api` terstruktur saat parameter `q` memicu pola mencurigakan serta memastikan aturan `RULE-01` mengecualikan 1x salah ketik password agar operasional tidak terganggu *False Positive*.
