export type Peran = "PENGGUNA" | "RTRW" | "ADMIN";

export function normalisasiPeran(value: unknown): Peran {
  if (value === "ADMIN" || value === "RTRW" || value === "PENGGUNA") {
    return value;
  }
  return "PENGGUNA";
}

export type Pengguna = {
  id: string;
  email: string;
  nama: string;
  peran: Peran;
};

export type Izin =
  | "pengajuan:buat"
  | "pengajuan:lihat"
  | "pengajuan:hapus-milik"
  | "pengajuan:hapus-semua"
  | "pengajuan:verifikasi"
  | "pengajuan:terbitkan"
  | "pengguna:lihat";

const IZIN: Record<Izin, readonly Peran[]> = {
  "pengajuan:buat": ["PENGGUNA"],
  "pengajuan:lihat": ["PENGGUNA", "RTRW", "ADMIN"],
  "pengajuan:hapus-milik": ["PENGGUNA"],
  "pengajuan:hapus-semua": ["ADMIN"],
  "pengajuan:verifikasi": ["RTRW"],
  "pengajuan:terbitkan": ["ADMIN"],
  "pengguna:lihat": ["ADMIN"],
};

export function boleh(pengguna: Pengguna | null, izin: Izin): boolean {
  return pengguna !== null && IZIN[izin].includes(pengguna.peran);
}

export function cakupanPengajuan(pengguna: Pengguna): Record<string, unknown> {
  return pengguna.peran === "ADMIN" ? {} : { pemilikId: pengguna.id };
}
