import { beforeEach, describe, expect, it, vi } from "vitest";

const { updateManyMock, findFirstMock, catatKejadianMock } = vi.hoisted(() => ({
  updateManyMock: vi.fn(),
  findFirstMock: vi.fn(),
  catatKejadianMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));
vi.mock("@/lib/dal", () => ({
  ambilSesi: vi.fn(),
}));
vi.mock("@/lib/log", () => ({
  catatKejadian: catatKejadianMock,
}));
vi.mock("@/lib/api/death-report", () => ({
  toDeathReport: vi.fn((row: Record<string, unknown>) => ({
    id: row.registrationNumber,
    status: row.status,
    notes: row.notes,
  })),
}));
vi.mock("../../backend/src/config/prisma", () => ({
  default: {
    deathReport: {
      updateMany: updateManyMock,
      findFirst: findFirstMock,
    },
    petugasWilayah: {
      findUnique: vi.fn(),
    },
  },
}));

import { ambilSesi } from "@/lib/dal";
import { PATCH } from "@/app/api/v1/reports/[registrationNumber]/route";

const mockedAmbilSesi = vi.mocked(ambilSesi);
const registrationNumber = "SRK-ANI-2026-001";
const context = {
  params: Promise.resolve({ registrationNumber }),
};

const sampleRow = {
  id: "row-ani-1",
  registrationNumber,
  status: "CERTIFICATE_ISSUED",
  submittedAt: new Date("2026-12-15T09:00:00.000Z"),
  consentAt: new Date("2026-12-15T09:00:00.000Z"),
  reporterName: "Ani",
  reporterNik: null,
  reporterContact: "ani@contoh.test",
  reporterProfileId: null,
  pemilikId: "u-ani",
  authMethod: "email",
  relation: "Anak",
  deceasedName: "Almarhum Ani Satu",
  deceasedNik: "3201010101011002",
  gender: "Laki-laki",
  dateOfBirth: "1955-05-10",
  dateOfDeath: "2026-12-01",
  timeOfDeath: "08:30",
  placeOfDeath: "Rumah",
  causeOfDeath: "Data sintetis Modul 11",
  address: "Jl. Melati No. 10",
  rt: "01",
  rw: "02",
  kelurahan: "Sukamaju",
  kecamatan: "Cibinong",
  city: "Bogor",
  assignedRTRW: {
    rt: "01",
    rw: "02",
    kelurahan: "Sukamaju",
    kecamatan: "Cibinong",
    city: "Bogor",
    officerName: "Petugas RT/RW",
    officerPhone: "",
    officerEmail: "",
    publicKeyEd25519: "",
  },
  documentNames: {
    ktpDeceasedName: "ktp-ani.pdf",
    kkDeceasedName: "kk-ani.pdf",
    hospitalLetterName: "surat-ani.pdf",
  },
  rtRwSignature: null,
  dukcapilIssuance: null,
  notes: "Catatan diperbarui",
};

describe("PATCH /api/v1/reports/[registrationNumber] (IDOR regression)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("tanpa sesi menghasilkan 401", async () => {
    mockedAmbilSesi.mockResolvedValue(null);

    const response = await PATCH(
      new Request(`http://localhost/api/v1/reports/${registrationNumber}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: "Uji tanpa sesi" }),
      }),
      context
    );

    expect(response.status).toBe(401);
    expect(updateManyMock).not.toHaveBeenCalled();
  });

  it("PENGGUNA Budi mengubah item milik Ani menghasilkan 404 dengan filter pemilikId u-budi", async () => {
    mockedAmbilSesi.mockResolvedValue({
      id: "u-budi",
      email: "budi@contoh.test",
      nama: "Budi",
      peran: "PENGGUNA",
    });
    updateManyMock.mockResolvedValue({ count: 0 });

    const response = await PATCH(
      new Request(`http://localhost/api/v1/reports/${registrationNumber}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: "Diubah Budi" }),
      }),
      context
    );

    expect(response.status).toBe(404);
    expect(updateManyMock).toHaveBeenCalledWith({
      where: { registrationNumber, pemilikId: "u-budi" },
      data: { notes: "Diubah Budi" },
    });
    expect(catatKejadianMock).toHaveBeenCalledWith("akses_ditolak", {
      userId: "u-budi",
      registrationNumber,
      rute: "PATCH /api/v1/reports/[registrationNumber]",
    });
  });

  it("ADMIN mengubah item milik Ani berhasil 200 tanpa pembatasan pemilikId", async () => {
    mockedAmbilSesi.mockResolvedValue({
      id: "u-admin",
      email: "admin@contoh.test",
      nama: "Admin",
      peran: "ADMIN",
    });
    updateManyMock.mockResolvedValue({ count: 1 });
    findFirstMock.mockResolvedValue(sampleRow);

    const response = await PATCH(
      new Request(`http://localhost/api/v1/reports/${registrationNumber}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: "Catatan diperbarui" }),
      }),
      context
    );

    expect(response.status).toBe(200);
    expect(updateManyMock).toHaveBeenCalledWith({
      where: { registrationNumber },
      data: { notes: "Catatan diperbarui" },
    });
    const body = await response.json();
    expect(body.report.notes).toBe("Catatan diperbarui");
  });
});
