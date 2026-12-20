# Bagian A — Keamanan Jaringan, TLS, Secrets, dan Pemulihan Data

## 1. Firewall, Segmentasi Jaringan, TLS, dan Pemeriksaan Secrets

- **Firewall & Segmentasi ([docker-compose.yml](../../docker-compose.yml)):**
  - Layanan internal `app` (port `3000`), `backend` (port `5000`), dan `db` PostgreSQL (port `5432`) hanya menggunakan `expose` pada jaringan terisolasi `internal`, tanpa `ports` ke antarmuka publik.
  - Kontainer dijalankan dengan `read_only: true`, `cap_drop: [ALL]`, dan `security_opt: [no-new-privileges:true]`.
  - Hanya layanan `proxy` (`nginxinc/nginx-unprivileged:1.27-alpine`) yang dipublikasikan secara terbatas pada `127.0.0.1:8080:8080` ([security/nginx.conf](../../security/nginx.conf)). Pada pengujian eksternal host/laptop (`nmap`), port internal `3000` dan `5432` tidak terekspos.
- **TLS Tanpa Protokol Usang:**
  - Pada lingkungan pengembangan lokal, komunikasi berjalan pada `http://localhost:3000` / `127.0.0.1:8080`. Untuk terminasi TLS pada reverse proxy produksi, standar konfigurasi menetapkan `ssl_protocols TLSv1.2 TLSv1.3;` (menonaktifkan SSLv3, TLS 1.0, dan TLS 1.1) serta *cipher suite* AEAD modern dan header `Strict-Transport-Security`.
- **Pemeriksaan Secrets pada Riwayat Git:**
  - `git ls-files "*.env*" "surkem/*.env*"` hanya mencatat `surkem/.env.example` dan `surkem/backend/.env.example`.
  - Direktori `.lab/` dan seluruh berkas `.env*` dikecualikan di `.gitignore`. Pemindaian `git grep` terhadap `app/`, `lib/`, `components/`, dan `kripto/Tugas 3/src/` bersih dari API key, token, atau kunci privat nyata.

## 2. Klasifikasi Data, Perlindungan, dan Uji Pemulihan Backup

### Klasifikasi dan Perlindungan Data WebSurkem

| Kelas Data | Contoh Data di WebSurkem | Kontrol Perlindungan |
|---|---|---|
| **Publik** | Nomor registrasi, tanggal pengajuan, status (`CERTIFICATE_ISSUED`, dll.) pada `/unduh` | Read-only tanpa PII (`lib/data.ts`), dilindungi security headers (`next.config.mjs`) |
| **Internal** | Log kejadian keamanan (`login_gagal`, `akses_ditolak`), konfigurasi wilayah `PetugasWilayah` | Log JSON terstruktur tanpa password/token/cookie; akses admin dibatasi RBAC |
| **Rahasia / PII** | `reporterNik`, `deceasedNik`, password akun, sesi, isi dokumen persyaratan | NIK dienkripsi AES-GCM (`backend/src/security/sensitive-data.js`), password di-hash `scrypt` (Better Auth), dokumen dilindungi enkripsi hibrida `X25519 + HKDF-SHA256 + AES-256-GCM` |

### Uji Pemulihan Backup (Tercatat)

Dijalankan menggunakan [scripts/uji-backup-restore.mjs](scripts/uji-backup-restore.mjs) terhadap PostgreSQL lokal pada 20 Desember 2026:

- **Snapshot Backup:** mengekspor 2 record sintetis `SRK-ANI-2026-*` ke `.lab/backup-surkem-t3.json` dengan checksum SHA-256 `57e30ff7bc5ff428b9f3071c3d9886c372cb5bd795a5fdd28050a790c40b0c5c`.
- **Simulasi Kehilangan & Pemulihan:** record `SRK-ANI-2026-001` dihapus dari tabel `DeathReport`, checksum berkas backup diverifikasi ulang, lalu record dipulihkan kembali ke PostgreSQL.
- **Waktu Tercatat:**
  - Waktu backup: **`484 ms`**
  - Waktu pemulihan (*restore* + verifikasi): **`93 ms`**
  - Hasil verifikasi: `{"registrationNumber":"SRK-ANI-2026-001","status":"CERTIFICATE_ISSUED"}` (utuh 100%).

## 3. Analisis Hasil Uji Sebelum–Sesudah Terhadap Risiko Prioritas

| Risiko Prioritas | Sebelum | Sesudah | Status Risiko | Alasan & Risiko Tersisa |
|---|---|---|---|---|
| **Layanan internal (`3000`/`5432`) terekspos** | Risiko tinggi bila port DB/app di-bind ke `0.0.0.0` | Terisolasi di network `internal` (`expose` saja), hanya `proxy` di `127.0.0.1:8080` | **Turun** | Tersisa: `nginx.conf` lokal masih HTTP; TLS 1.2/1.3 wajib diaktifkan pada host produksi |
| **Kebocoran secrets di repo** | Risiko kebocoran `.env` atau cookie sesi `.lab/` | `.env*` dan `.lab/` di `.gitignore`; hanya `.env.example` yang terlacak | **Turun** | Tersisa: perlu *pre-commit hook* / `gitleaks` CI agar tetap terjaga |
| **Kehilangan data tanpa uji restore** | Backup belum pernah diuji pemulihannya | Uji restore tercatat berhasil dalam **`93 ms`** dengan verifikasi SHA-256 | **Turun** | Tersisa: perlu penjadwalan backup otomatis harian di luar host utama |
