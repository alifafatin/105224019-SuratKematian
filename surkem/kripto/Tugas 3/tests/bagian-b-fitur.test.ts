import { describe, expect, it } from "vitest";
import { BrankasKunciX25519 } from "../src/manajemen-kunci";
import {
  dekripsiDokumenPengajuan,
  enkripsiDokumenPengajuan,
} from "../src/enkripsi-dokumen";

const PASSPHRASE_V1 = "Passphrase-Sintetis-Dukcapil-V1!";
const PASSPHRASE_V2 = "Passphrase-Sintetis-Dukcapil-V2!";

describe("Tugas 3 Bagian B — Brankas Dokumen Hibrida & Manajemen Kunci X25519", () => {
  it("1. Pembangkitan, pembungkusan scrypt+AES-GCM, dan pembukaan kunci privat dengan passphrase benar", () => {
    const brankas = new BrankasKunciX25519();
    const entri = brankas.bangkitkanKunci(
      "dukcapil-enc-v1",
      "Dukcapil Kota Bandung",
      PASSPHRASE_V1
    );

    expect(entri.status).toBe("ACTIVE");
    expect(entri.publicKeyPem).toContain("BEGIN PUBLIC KEY");
    expect(entri.wrappedPrivateKey.kdf).toBe("scrypt");

    const privatePem = brankas.bukaKunciPrivat("dukcapil-enc-v1", PASSPHRASE_V1);
    expect(privatePem).toContain("BEGIN PRIVATE KEY");
  });

  it("2. Enkripsi hibrida dokumen pengajuan warga dan dekripsi oleh Dukcapil menghasilkan isi identik", () => {
    const brankas = new BrankasKunciX25519();
    brankas.bangkitkanKunci(
      "dukcapil-enc-v1",
      "Dukcapil Kota Bandung",
      PASSPHRASE_V1
    );

    const dokumenAsli = Buffer.from(
      "PDF-SINTETIS: Surat Keterangan Kematian RSUD - SRK-T3-2026-001",
      "utf8"
    );

    const amplop = enkripsiDokumenPengajuan(
      brankas,
      "dukcapil-enc-v1",
      "SRK-T3-2026-001",
      "surat-kematian-contoh.pdf",
      dokumenAsli
    );

    expect(amplop.version).toBe("surkem-hybrid-v1");
    expect(amplop.ciphertextBase64).not.toContain("PDF-SINTETIS");

    const hasilDekripsi = dekripsiDokumenPengajuan(
      brankas,
      amplop,
      PASSPHRASE_V1
    );
    expect(hasilDekripsi.equals(dokumenAsli)).toBe(true);
  });

  it("3. Rotasi kunci menandai kunci lama ROTATED; arsip lama tetap bisa didekripsi sedangkan enkripsi baru memakai kunci baru", () => {
    const brankas = new BrankasKunciX25519();
    brankas.bangkitkanKunci(
      "dukcapil-enc-v1",
      "Dukcapil Kota Bandung",
      PASSPHRASE_V1
    );

    const dokumenLama = Buffer.from("Dokumen lama sebelum rotasi", "utf8");
    const amplopLama = enkripsiDokumenPengajuan(
      brankas,
      "dukcapil-enc-v1",
      "SRK-T3-2026-002",
      "kk-contoh.pdf",
      dokumenLama
    );

    const kunciBaru = brankas.rotasiKunci(
      "dukcapil-enc-v1",
      "dukcapil-enc-v2",
      PASSPHRASE_V2
    );

    expect(brankas.ambilStatus("dukcapil-enc-v1")).toBe("ROTATED");
    expect(kunciBaru.status).toBe("ACTIVE");

    // Kunci ROTATED ditolak untuk enkripsi baru
    expect(() =>
      enkripsiDokumenPengajuan(
        brankas,
        "dukcapil-enc-v1",
        "SRK-T3-2026-003",
        "ktp.pdf",
        dokumenLama
      )
    ).toThrow("KUNCI_TIDAK_AKTIF_ROTATED");

    // Arsip lama tetap bisa didekripsi
    const dekripsiLama = dekripsiDokumenPengajuan(
      brankas,
      amplopLama,
      PASSPHRASE_V1
    );
    expect(dekripsiLama.equals(dokumenLama)).toBe(true);
  });

  it("4. [Negatif] Pencabutan kunci (REVOKED) memblokir enkripsi maupun dekripsi, dan passphrase salah ditolak", () => {
    const brankas = new BrankasKunciX25519();
    brankas.bangkitkanKunci(
      "dukcapil-enc-v1",
      "Dukcapil Kota Bandung",
      PASSPHRASE_V1
    );

    const amplop = enkripsiDokumenPengajuan(
      brankas,
      "dukcapil-enc-v1",
      "SRK-T3-2026-004",
      "ktp.pdf",
      Buffer.from("Isi KTP sintetis", "utf8")
    );

    // Passphrase salah ditolak oleh AES-256-GCM authTag
    expect(() =>
      dekripsiDokumenPengajuan(brankas, amplop, "Passphrase-Salah-123!")
    ).toThrow();

    brankas.cabutKunci("dukcapil-enc-v1", "Simulasi kompromi kunci");
    expect(brankas.ambilStatus("dukcapil-enc-v1")).toBe("REVOKED");

    expect(() =>
      enkripsiDokumenPengajuan(
        brankas,
        "dukcapil-enc-v1",
        "SRK-T3-2026-005",
        "ktp.pdf",
        Buffer.from("Baru", "utf8")
      )
    ).toThrow("KUNCI_TIDAK_AKTIF_REVOKED");

    expect(() =>
      dekripsiDokumenPengajuan(brankas, amplop, PASSPHRASE_V1)
    ).toThrow("KUNCI_SUDAH_DICABUT");
  });

  it("5. [Negatif] Manipulasi ciphertext atau metadata AAD (registrationNumber) menggagalkan dekripsi", () => {
    const brankas = new BrankasKunciX25519();
    brankas.bangkitkanKunci(
      "dukcapil-enc-v1",
      "Dukcapil Kota Bandung",
      PASSPHRASE_V1
    );

    const amplop = enkripsiDokumenPengajuan(
      brankas,
      "dukcapil-enc-v1",
      "SRK-T3-2026-006",
      "surat.pdf",
      Buffer.from("Isi asli surat", "utf8")
    );

    const amplopDimanipulasi = {
      ...amplop,
      registrationNumber: "SRK-T3-2026-999",
    };

    expect(() =>
      dekripsiDokumenPengajuan(brankas, amplopDimanipulasi, PASSPHRASE_V1)
    ).toThrow();
  });
});
