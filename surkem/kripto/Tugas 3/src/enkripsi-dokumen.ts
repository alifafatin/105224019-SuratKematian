import {
  createCipheriv,
  createDecipheriv,
  createPrivateKey,
  createPublicKey,
  diffieHellman,
  generateKeyPairSync,
  hkdfSync,
  randomBytes,
} from "node:crypto";
import type { BrankasKunciX25519 } from "./manajemen-kunci";

export interface AmplopDokumenTerenkripsi {
  version: "surkem-hybrid-v1";
  recipientKeyId: string;
  registrationNumber: string;
  namaDokumen: string;
  ephemeralPublicKeyPem: string;
  saltHex: string;
  ivHex: string;
  authTagHex: string;
  ciphertextBase64: string;
}

function buatAad(
  registrationNumber: string,
  namaDokumen: string,
  recipientKeyId: string
): Buffer {
  return Buffer.from(
    `${registrationNumber}|${namaDokumen}|${recipientKeyId}`,
    "utf8"
  );
}

/**
 * Mengenkripsi isi dokumen pengajuan warga (mis. KTP, KK, surat medis)
 * menuju kunci publik X25519 aktif milik Dukcapil menggunakan
 * X25519 Ephemeral ECDH + HKDF-SHA256 + AES-256-GCM.
 */
export function enkripsiDokumenPengajuan(
  brankas: BrankasKunciX25519,
  recipientKeyId: string,
  registrationNumber: string,
  namaDokumen: string,
  isiDokumen: Buffer
): AmplopDokumenTerenkripsi {
  const kunciPenerima = brankas.ambilKunciAktif(recipientKeyId);

  const ephemeral = generateKeyPairSync("x25519", {
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });

  const sharedSecret = diffieHellman({
    privateKey: createPrivateKey(ephemeral.privateKey),
    publicKey: createPublicKey(kunciPenerima.publicKeyPem),
  });

  const salt = randomBytes(16);
  const info = Buffer.from(
    `surkem:dokumen:${registrationNumber}:${recipientKeyId}`,
    "utf8"
  );
  const dek = Buffer.from(hkdfSync("sha256", sharedSecret, salt, info, 32));

  const iv = randomBytes(12);
  const aad = buatAad(registrationNumber, namaDokumen, recipientKeyId);
  const cipher = createCipheriv("aes-256-gcm", dek, iv);
  cipher.setAAD(aad);

  const ciphertext = Buffer.concat([cipher.update(isiDokumen), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    version: "surkem-hybrid-v1",
    recipientKeyId,
    registrationNumber,
    namaDokumen,
    ephemeralPublicKeyPem: ephemeral.publicKey,
    saltHex: salt.toString("hex"),
    ivHex: iv.toString("hex"),
    authTagHex: authTag.toString("hex"),
    ciphertextBase64: ciphertext.toString("base64"),
  };
}

/**
 * Mendekripsi amplop dokumen pengajuan menggunakan kunci privat X25519 Dukcapil
 * (baik berstatus ACTIVE maupun ROTATED, tetapi ditolak jika REVOKED).
 */
export function dekripsiDokumenPengajuan(
  brankas: BrankasKunciX25519,
  amplop: AmplopDokumenTerenkripsi,
  passphrase: string
): Buffer {
  const privateKeyPem = brankas.bukaKunciPrivat(
    amplop.recipientKeyId,
    passphrase
  );

  const sharedSecret = diffieHellman({
    privateKey: createPrivateKey(privateKeyPem),
    publicKey: createPublicKey(amplop.ephemeralPublicKeyPem),
  });

  const info = Buffer.from(
    `surkem:dokumen:${amplop.registrationNumber}:${amplop.recipientKeyId}`,
    "utf8"
  );
  const dek = Buffer.from(
    hkdfSync(
      "sha256",
      sharedSecret,
      Buffer.from(amplop.saltHex, "hex"),
      info,
      32
    )
  );

  const aad = buatAad(
    amplop.registrationNumber,
    amplop.namaDokumen,
    amplop.recipientKeyId
  );
  const decipher = createDecipheriv(
    "aes-256-gcm",
    dek,
    Buffer.from(amplop.ivHex, "hex")
  );
  decipher.setAAD(aad);
  decipher.setAuthTag(Buffer.from(amplop.authTagHex, "hex"));

  return Buffer.concat([
    decipher.update(Buffer.from(amplop.ciphertextBase64, "base64")),
    decipher.final(),
  ]);
}
