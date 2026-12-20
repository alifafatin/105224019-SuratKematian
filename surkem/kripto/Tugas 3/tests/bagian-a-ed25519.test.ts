import { describe, expect, it } from "vitest";
import {
  bangkitkanKunciEd25519,
  tandatanganiVerifikasiRTRW,
  verifikasiDanTerbitkanAktaDukcapil,
  verifikasiKeaslianAktaPublik,
  type LaporanSurkemTersign,
} from "../src/ed25519-alur-utama";

function buatLaporanSintetis(): LaporanSurkemTersign {
  return {
    data: {
      registrationNumber: "SRK-T3-2026-001",
      deceasedName: "Almarhum Sintetis",
      deceasedNikHash: "sha256-nik-sintetis-001",
      dateOfDeath: "2026-12-10",
      rt: "01",
      rw: "02",
      kelurahan: "Sukamaju",
      kecamatan: "Cibinong",
      city: "Bogor",
    },
    status: "AWAITING_RTRW_APPROVAL",
    rtRwSignature: null,
    dukcapilIssuance: null,
  };
}

describe("Tugas 3 Bagian A — Integrasi Tanda Tangan Digital Ed25519 WebSurkem", () => {
  it("1. Membangkitkan pasangan kunci Ed25519 valid untuk RT/RW dan Dukcapil", () => {
    const kunciRTRW = bangkitkanKunciEd25519("rtrw-01-02-v1");
    const kunciDukcapil = bangkitkanKunciEd25519("dukcapil-2026-v1");

    expect(kunciRTRW.publicKeyPem).toContain("BEGIN PUBLIC KEY");
    expect(kunciRTRW.privateKeyPem).toContain("BEGIN PRIVATE KEY");
    expect(kunciDukcapil.publicKeyPem).not.toBe(kunciRTRW.publicKeyPem);
  });

  it("2. RT/RW menandatangani pengajuan dan mengubah status ke ED25519_SIGNED", () => {
    const kunciRTRW = bangkitkanKunciEd25519("rtrw-01-02-v1");
    const awal = buatLaporanSintetis();

    const tersign = tandatanganiVerifikasiRTRW(awal, kunciRTRW, "Ketua RT 01");

    expect(tersign.status).toBe("ED25519_SIGNED");
    expect(tersign.rtRwSignature?.algorithm).toBe("Ed25519");
    expect(tersign.rtRwSignature?.keyId).toBe("rtrw-01-02-v1");
    expect(tersign.rtRwSignature?.signatureBase64.length).toBeGreaterThan(20);
  });

  it("3. Dukcapil memverifikasi tanda tangan RT/RW dan menerbitkan akta (CERTIFICATE_ISSUED)", () => {
    const kunciRTRW = bangkitkanKunciEd25519("rtrw-01-02-v1");
    const kunciDukcapil = bangkitkanKunciEd25519("dukcapil-2026-v1");
    const tersign = tandatanganiVerifikasiRTRW(
      buatLaporanSintetis(),
      kunciRTRW,
      "Ketua RT 01"
    );

    const terbit = verifikasiDanTerbitkanAktaDukcapil(
      tersign,
      kunciRTRW.publicKeyPem,
      kunciDukcapil,
      "Admin Dukcapil"
    );

    expect(terbit.status).toBe("CERTIFICATE_ISSUED");
    expect(terbit.dukcapilIssuance?.signerRole).toBe("ADMIN");
    expect(terbit.dukcapilIssuance?.payloadHashSha256).toBe(
      terbit.rtRwSignature?.payloadHashSha256
    );
  });

  it("4. Verifikasi publik keaslian akta mengembalikan valid=true untuk akta sah", () => {
    const kunciRTRW = bangkitkanKunciEd25519("rtrw-01-02-v1");
    const kunciDukcapil = bangkitkanKunciEd25519("dukcapil-2026-v1");
    const tersign = tandatanganiVerifikasiRTRW(
      buatLaporanSintetis(),
      kunciRTRW,
      "Ketua RT 01"
    );
    const terbit = verifikasiDanTerbitkanAktaDukcapil(
      tersign,
      kunciRTRW.publicKeyPem,
      kunciDukcapil,
      "Admin Dukcapil"
    );

    const hasil = verifikasiKeaslianAktaPublik(
      terbit,
      kunciRTRW.publicKeyPem,
      kunciDukcapil.publicKeyPem
    );

    expect(hasil).toEqual({ valid: true });
  });

  it("5. [Negatif] Manipulasi data almarhum setelah tanda tangan RT/RW ditolak Dukcapil", () => {
    const kunciRTRW = bangkitkanKunciEd25519("rtrw-01-02-v1");
    const kunciDukcapil = bangkitkanKunciEd25519("dukcapil-2026-v1");
    const tersign = tandatanganiVerifikasiRTRW(
      buatLaporanSintetis(),
      kunciRTRW,
      "Ketua RT 01"
    );

    const dimanipulasi: LaporanSurkemTersign = {
      ...tersign,
      data: {
        ...tersign.data,
        deceasedName: "Nama Dimanipulasi",
      },
    };

    expect(() =>
      verifikasiDanTerbitkanAktaDukcapil(
        dimanipulasi,
        kunciRTRW.publicKeyPem,
        kunciDukcapil,
        "Admin Dukcapil"
      )
    ).toThrow("TOLAK_TANDA_TANGAN_TIDAK_VALID");
  });

  it("6. [Negatif] Tanda tangan menggunakan kunci privat palsu ditolak oleh kunci publik terdaftar", () => {
    const kunciRTRWTerdaftar = bangkitkanKunciEd25519("rtrw-01-02-v1");
    const kunciPalsu = bangkitkanKunciEd25519("rtrw-palsu");
    const kunciDukcapil = bangkitkanKunciEd25519("dukcapil-2026-v1");

    const tersignPalsu = tandatanganiVerifikasiRTRW(
      buatLaporanSintetis(),
      kunciPalsu,
      "Penyerang"
    );

    expect(() =>
      verifikasiDanTerbitkanAktaDukcapil(
        tersignPalsu,
        kunciRTRWTerdaftar.publicKeyPem,
        kunciDukcapil,
        "Admin Dukcapil"
      )
    ).toThrow("TOLAK_TANDA_TANGAN_TIDAK_VALID");
  });
});
