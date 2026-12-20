# KEPUTUSAN.md — Perancangan Fitur Kriptografi & Manajemen Kunci (Bagian B)

## 1. Kebutuhan Produk (WebSurkem)

Pada halaman detail berkas WebSurkem (`app/dashboard/[id]/page.tsx`), sistem saat ini hanya menyimpan nama file persyaratan (KTP almarhum, Kartu Keluarga, surat medis/kematian, dan KTP pelapor) tanpa menyimpan isi dokumennya. Ketika isi dokumen sensitif tersebut mulai disimpan, berkas yang diunggah warga (`PENGGUNA`) harus terlindungi secara *end-to-end* menuju petugas Dukcapil (`ADMIN`) dan memiliki mekanisme rotasi serta pencabutan kunci apabila terjadi pergantian petugas atau dugaan kebocoran kunci.

## 2. Perbandingan Alternatif Enkripsi Dokumen

| Kriteria | Alternatif 1: Simetris Statis (`AES-256-GCM` satu kunci server) | Alternatif 2: `RSA-OAEP` (2048/3072-bit) + `AES-256-GCM` | Alternatif 3: **Enkripsi Hibrida `X25519` + `HKDF-SHA256` + `AES-256-GCM` (Dipilih)** |
|---|---|---|---|
| **Pemisahan Pengirim–Penerima** | Lemah: kunci enkripsi dan dekripsi identik | Kuat: pengirim hanya memakai kunci publik penerima | **Kuat:** pengirim hanya memakai kunci publik `X25519` aktif milik Dukcapil |
| **Forward Secrecy per Dokumen** | Tidak ada | Tidak ada (seluruh dokumen bergantung pada 1 kunci privat RSA statis) | **Ada:** setiap dokumen memakai pasangan kunci *ephemeral* `X25519` baru |
| **Ukuran Kunci & Kinerja** | Sangat cepat | Kunci besar (2048–3072 bit), operasi dekripsi lebih berat | **Cepat & ringkas:** kunci 32 byte, dukungan bawaan `node:crypto` |
| **Pengikatan Konteks** | Harus disusun manual di AAD | Harus disusun manual di AAD | **Kuat:** `HKDF-SHA256` mengikat `info` ke `registrationNumber` dan `keyId`, ditambah AAD pada `AES-256-GCM` |

**Keputusan:** Memilih **Alternatif 3 (`X25519` Ephemeral ECDH + `HKDF-SHA256` + `AES-256-GCM`)** menggunakan primitif standar `node:crypto` tanpa membuat algoritma baru.

## 3. Perbandingan Penyimpanan & Siklus Hidup Kunci Privat

| Aspek | Alternatif A: Simpan PKCS8 PEM Plaintext | Alternatif B: **Key-Wrapping `scrypt` + `AES-256-GCM` & Status Kunci (Dipilih)** |
|---|---|---|
| **Keamanan saat Rest** | Rentan bila file/database bocor | Kunci privat terenkripsi dengan KEK turunan `scrypt` (`N=16384, r=8, p=1`) dan `AES-256-GCM` |
| **Rotasi Kunci** | Menghapus kunci lama membuat arsip lama gagal dibuka | Status `ROTATED` memblokir enkripsi baru namun tetap mengizinkan dekripsi arsip lama berdasarkan `recipientKeyId` |
| **Pencabutan Kunci** | Tidak terstruktur | Status `REVOKED` (beserta `revokedAt` & `revocationReason`) memblokir permanen enkripsi maupun pembukaan kunci |

**Keputusan:** Memilih **Alternatif B** pada [src/manajemen-kunci.ts](src/manajemen-kunci.ts) agar siklus hidup kunci (pembangkitan, penyimpanan terbungkus, rotasi, dan pencabutan) terkelola penuh tanpa menyimpan kunci privat plaintext di repositori maupun memori persisten.
