import {
  createCipheriv,
  createDecipheriv,
  generateKeyPairSync,
  randomBytes,
  scryptSync,
} from "node:crypto";

export type StatusKunci = "ACTIVE" | "ROTATED" | "REVOKED";

export interface KunciPrivatTerbungkus {
  kdf: "scrypt";
  saltHex: string;
  ivHex: string;
  authTagHex: string;
  ciphertextHex: string;
}

export interface EntriKunciX25519 {
  keyId: string;
  pemilik: string;
  status: StatusKunci;
  publicKeyPem: string;
  wrappedPrivateKey: KunciPrivatTerbungkus;
  createdAt: string;
  rotatedAt?: string;
  revokedAt?: string;
  revocationReason?: string;
}

export class BrankasKunciX25519 {
  private readonly daftarKunci = new Map<string, EntriKunciX25519>();

  /**
   * Membungkus (wrap) kunci privat PKCS8 PEM memakai scrypt + AES-256-GCM
   * sehingga tidak pernah disimpan dalam bentuk plaintext.
   */
  private bungkusKunciPrivat(
    privateKeyPem: string,
    passphrase: string
  ): KunciPrivatTerbungkus {
    if (passphrase.length < 12) {
      throw new Error("PASSPHRASE_TERLALU_PENDEK");
    }

    const salt = randomBytes(16);
    const kek = scryptSync(passphrase, salt, 32, { N: 16384, r: 8, p: 1 });
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", kek, iv);
    const ciphertext = Buffer.concat([
      cipher.update(privateKeyPem, "utf8"),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();

    return {
      kdf: "scrypt",
      saltHex: salt.toString("hex"),
      ivHex: iv.toString("hex"),
      authTagHex: authTag.toString("hex"),
      ciphertextHex: ciphertext.toString("hex"),
    };
  }

  /**
   * Membuka (unwrap) kunci privat terenkripsi menggunakan passphrase KEK.
   */
  bukaKunciPrivat(keyId: string, passphrase: string): string {
    const entri = this.daftarKunci.get(keyId);
    if (!entri) {
      throw new Error("KUNCI_TIDAK_DITEMUKAN");
    }
    if (entri.status === "REVOKED") {
      throw new Error("KUNCI_SUDAH_DICABUT");
    }

    const { saltHex, ivHex, authTagHex, ciphertextHex } =
      entri.wrappedPrivateKey;
    const kek = scryptSync(passphrase, Buffer.from(saltHex, "hex"), 32, {
      N: 16384,
      r: 8,
      p: 1,
    });

    const decipher = createDecipheriv(
      "aes-256-gcm",
      kek,
      Buffer.from(ivHex, "hex")
    );
    decipher.setAuthTag(Buffer.from(authTagHex, "hex"));

    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(ciphertextHex, "hex")),
      decipher.final(),
    ]);
    return plaintext.toString("utf8");
  }

  /**
   * Membangkitkan pasangan kunci X25519 baru dan menyimpannya dalam kondisi terbungkus.
   */
  bangkitkanKunci(
    keyId: string,
    pemilik: string,
    passphrase: string
  ): EntriKunciX25519 {
    if (this.daftarKunci.has(keyId)) {
      throw new Error("KEY_ID_SUDAH_ADA");
    }

    const { publicKey, privateKey } = generateKeyPairSync("x25519", {
      publicKeyEncoding: { type: "spki", format: "pem" },
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
    });

    const entri: EntriKunciX25519 = {
      keyId,
      pemilik,
      status: "ACTIVE",
      publicKeyPem: publicKey,
      wrappedPrivateKey: this.bungkusKunciPrivat(privateKey, passphrase),
      createdAt: new Date().toISOString(),
    };

    this.daftarKunci.set(keyId, entri);
    return entri;
  }

  /**
   * Mengambil kunci publik yang masih ACTIVE (ditolak bila ROTATED/REVOKED).
   */
  ambilKunciAktif(keyId: string): EntriKunciX25519 {
    const entri = this.daftarKunci.get(keyId);
    if (!entri) {
      throw new Error("KUNCI_TIDAK_DITEMUKAN");
    }
    if (entri.status !== "ACTIVE") {
      throw new Error(`KUNCI_TIDAK_AKTIF_${entri.status}`);
    }
    return entri;
  }

  /**
   * Rotasi kunci: menandai kunci lama sebagai ROTATED (masih bisa dekripsi arsip lama)
   * dan membangkitkan kunci ACTIVE baru.
   */
  rotasiKunci(
    oldKeyId: string,
    newKeyId: string,
    passphraseBaru: string
  ): EntriKunciX25519 {
    const lama = this.daftarKunci.get(oldKeyId);
    if (!lama) {
      throw new Error("KUNCI_LAMA_TIDAK_DITEMUKAN");
    }
    if (lama.status === "REVOKED") {
      throw new Error("TIDAK_BISA_ROTASI_KUNCI_DICABUT");
    }

    lama.status = "ROTATED";
    lama.rotatedAt = new Date().toISOString();

    return this.bangkitkanKunci(newKeyId, lama.pemilik, passphraseBaru);
  }

  /**
   * Pencabutan kunci (revocation): memblokir penggunaan kunci secara permanen.
   */
  cabutKunci(keyId: string, alasan: string): EntriKunciX25519 {
    const entri = this.daftarKunci.get(keyId);
    if (!entri) {
      throw new Error("KUNCI_TIDAK_DITEMUKAN");
    }

    entri.status = "REVOKED";
    entri.revokedAt = new Date().toISOString();
    entri.revocationReason = alasan;
    return entri;
  }

  ambilStatus(keyId: string): StatusKunci | undefined {
    return this.daftarKunci.get(keyId)?.status;
  }
}
