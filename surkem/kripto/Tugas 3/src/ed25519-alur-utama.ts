import {
  createHash,
  generateKeyPairSync,
  sign,
  verify,
} from "node:crypto";

export interface PasanganKunciEd25519 {
  keyId: string;
  publicKeyPem: string;
  privateKeyPem: string;
}

export interface DataPengajuanKanonik {
  registrationNumber: string;
  deceasedName: string;
  deceasedNikHash: string;
  dateOfDeath: string;
  rt: string;
  rw: string;
  kelurahan: string;
  kecamatan: string;
  city: string;
}

export interface TandaTanganDigital {
  algorithm: "Ed25519";
  keyId: string;
  signerRole: "RTRW" | "ADMIN";
  signerName: string;
  publicKeyPem: string;
  payloadHashSha256: string;
  signatureBase64: string;
  signedAt: string;
}

export interface LaporanSurkemTersign {
  data: DataPengajuanKanonik;
  status: "AWAITING_RTRW_APPROVAL" | "ED25519_SIGNED" | "CERTIFICATE_ISSUED";
  rtRwSignature: TandaTanganDigital | null;
  dukcapilIssuance: TandaTanganDigital | null;
}

/**
 * Membangkitkan pasangan kunci Ed25519 standar (SPKI + PKCS8 PEM)
 * untuk peran petugas RT/RW atau Dukcapil (ADMIN).
 */
export function bangkitkanKunciEd25519(keyId: string): PasanganKunciEd25519 {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519", {
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });

  return {
    keyId,
    publicKeyPem: publicKey,
    privateKeyPem: privateKey,
  };
}

/**
 * Membuat representasi kanonik deterministik agar perubahan sekecil apa pun
 * pada data almarhum atau wilayah langsung terdeteksi oleh verifikasi tanda tangan.
 */
export function kanonisasiPayloadPengajuan(
  data: DataPengajuanKanonik
): { payloadBuffer: Buffer; payloadHashSha256: string } {
  const ordered = {
    registrationNumber: data.registrationNumber,
    deceasedName: data.deceasedName,
    deceasedNikHash: data.deceasedNikHash,
    dateOfDeath: data.dateOfDeath,
    rt: data.rt,
    rw: data.rw,
    kelurahan: data.kelurahan,
    kecamatan: data.kecamatan,
    city: data.city,
  };

  const payloadBuffer = Buffer.from(JSON.stringify(ordered), "utf8");
  const payloadHashSha256 = createHash("sha256")
    .update(payloadBuffer)
    .digest("hex");

  return { payloadBuffer, payloadHashSha256 };
}

/**
 * Tahap 1 Alur Utama: Ketua RT/RW menandatangani pengajuan menggunakan kunci privat Ed25519
 * sehingga status berubah menjadi ED25519_SIGNED.
 */
export function tandatanganiVerifikasiRTRW(
  laporan: LaporanSurkemTersign,
  kunciRTRW: PasanganKunciEd25519,
  namaPetugas: string
): LaporanSurkemTersign {
  const { payloadBuffer, payloadHashSha256 } = kanonisasiPayloadPengajuan(
    laporan.data
  );

  const signature = sign(null, payloadBuffer, kunciRTRW.privateKeyPem);

  return {
    ...laporan,
    status: "ED25519_SIGNED",
    rtRwSignature: {
      algorithm: "Ed25519",
      keyId: kunciRTRW.keyId,
      signerRole: "RTRW",
      signerName: namaPetugas,
      publicKeyPem: kunciRTRW.publicKeyPem,
      payloadHashSha256,
      signatureBase64: signature.toString("base64"),
      signedAt: new Date().toISOString(),
    },
  };
}

/**
 * Tahap 2 Alur Utama: Dukcapil memverifikasi tanda tangan RT/RW menggunakan
 * kunci publik tepercaya (dari registri wilayah) sebelum menerbitkan akta (CERTIFICATE_ISSUED).
 */
export function verifikasiDanTerbitkanAktaDukcapil(
  laporan: LaporanSurkemTersign,
  kunciPublikRTRWTerpercayaPem: string,
  kunciDukcapil: PasanganKunciEd25519,
  namaPetugasDukcapil: string
): LaporanSurkemTersign {
  if (laporan.status !== "ED25519_SIGNED" || !laporan.rtRwSignature) {
    throw new Error("TOLAK_BELUM_DIVERIFIKASI_RTRW");
  }

  const { payloadBuffer, payloadHashSha256 } = kanonisasiPayloadPengajuan(
    laporan.data
  );

  if (payloadHashSha256 !== laporan.rtRwSignature.payloadHashSha256) {
    throw new Error("TOLAK_TANDA_TANGAN_TIDAK_VALID");
  }

  const sigRtrw = Buffer.from(laporan.rtRwSignature.signatureBase64, "base64");
  const validRtrw = verify(
    null,
    payloadBuffer,
    kunciPublikRTRWTerpercayaPem,
    sigRtrw
  );

  if (!validRtrw) {
    throw new Error("TOLAK_TANDA_TANGAN_TIDAK_VALID");
  }

  const signatureDukcapil = sign(
    null,
    payloadBuffer,
    kunciDukcapil.privateKeyPem
  );

  return {
    ...laporan,
    status: "CERTIFICATE_ISSUED",
    dukcapilIssuance: {
      algorithm: "Ed25519",
      keyId: kunciDukcapil.keyId,
      signerRole: "ADMIN",
      signerName: namaPetugasDukcapil,
      publicKeyPem: kunciDukcapil.publicKeyPem,
      payloadHashSha256,
      signatureBase64: signatureDukcapil.toString("base64"),
      signedAt: new Date().toISOString(),
    },
  };
}

/**
 * Tahap 3 Alur Utama: Verifikasi publik keaslian akta (/unduh) oleh warga/pihak ketiga
 * dengan memvalidasi tanda tangan RT/RW dan Dukcapil terhadap kunci publik tepercaya.
 */
export function verifikasiKeaslianAktaPublik(
  laporan: LaporanSurkemTersign,
  kunciPublikRTRWTerpercayaPem: string,
  kunciPublikDukcapilTerpercayaPem: string
): { valid: boolean; alasan?: string } {
  if (
    laporan.status !== "CERTIFICATE_ISSUED" ||
    !laporan.rtRwSignature ||
    !laporan.dukcapilIssuance
  ) {
    return { valid: false, alasan: "Akta belum diterbitkan secara lengkap." };
  }

  const { payloadBuffer, payloadHashSha256 } = kanonisasiPayloadPengajuan(
    laporan.data
  );

  if (
    payloadHashSha256 !== laporan.rtRwSignature.payloadHashSha256 ||
    payloadHashSha256 !== laporan.dukcapilIssuance.payloadHashSha256
  ) {
    return { valid: false, alasan: "Ringkasan payload tidak cocok." };
  }

  const validRtrw = verify(
    null,
    payloadBuffer,
    kunciPublikRTRWTerpercayaPem,
    Buffer.from(laporan.rtRwSignature.signatureBase64, "base64")
  );
  if (!validRtrw) {
    return { valid: false, alasan: "Tanda tangan RT/RW tidak valid." };
  }

  const validDukcapil = verify(
    null,
    payloadBuffer,
    kunciPublikDukcapilTerpercayaPem,
    Buffer.from(laporan.dukcapilIssuance.signatureBase64, "base64")
  );
  if (!validDukcapil) {
    return { valid: false, alasan: "Tanda tangan Dukcapil tidak valid." };
  }

  return { valid: true };
}
