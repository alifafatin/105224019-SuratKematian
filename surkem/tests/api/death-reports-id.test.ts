import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/dal", () => ({ ambilSesi: vi.fn() }));

import { revalidateTag } from "next/cache";
import { ambilSesi } from "@/lib/dal";
import {
  DELETE,
  GET,
  PATCH,
} from "@/app/api/v1/reports/[registrationNumber]/route";
import prisma from "../../backend/src/config/prisma";
import { resetDeathReports } from "./death-report-fixture";

const mockedRevalidateTag = vi.mocked(revalidateTag);
const mockedAmbilSesi = vi.mocked(ambilSesi);
const admin = {
  id: "admin-test",
  email: "admin@example.test",
  nama: "Admin Uji",
  peran: "ADMIN" as const,
};
const warga = {
  id: "warga-test",
  email: "warga@example.test",
  nama: "Warga Uji",
  peran: "PENGGUNA" as const,
};
const petugas = {
  id: "petugas-test",
  email: "petugas@example.test",
  nama: "Petugas Uji",
  peran: "RTRW" as const,
};
const registrationNumber = "SRK-20261016-ABCDEF";
const context = {
  params: Promise.resolve({ registrationNumber }),
};

beforeEach(async () => {
  mockedRevalidateTag.mockClear();
  mockedAmbilSesi.mockResolvedValue(admin);
  await prisma.petugasWilayah.deleteMany();
  await resetDeathReports();
  await prisma.authUser.upsert({
    where: { email: warga.email },
    create: {
      id: warga.id,
      email: warga.email,
      name: warga.nama,
      role: warga.peran,
    },
    update: { role: warga.peran },
  });
  await prisma.authUser.upsert({
    where: { email: petugas.email },
    create: {
      id: petugas.id,
      email: petugas.email,
      name: petugas.nama,
      role: petugas.peran,
    },
    update: { role: petugas.peran },
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("/api/v1/reports/{registrationNumber}", () => {
  it("PENGGUNA dapat membaca pengajuannya sendiri", async () => {
    mockedAmbilSesi.mockResolvedValue(warga);
    await prisma.deathReport.update({
      where: { registrationNumber },
      data: { pemilikId: warga.id },
    });

    const response = await GET(
      new Request(`http://localhost/api/v1/reports/${registrationNumber}`),
      context
    );

    expect(response.status).toBe(200);
  });

  it("PENGGUNA menerima 404 untuk pengajuan milik akun lain", async () => {
    mockedAmbilSesi.mockResolvedValue(warga);
    const response = await GET(
      new Request(`http://localhost/api/v1/reports/${registrationNumber}`),
      context
    );

    expect(response.status).toBe(404);
  });

  it("RTRW hanya dapat membaca pengajuan di wilayah tugas tepercaya", async () => {
    mockedAmbilSesi.mockResolvedValue(petugas);
    await prisma.petugasWilayah.create({
      data: {
        userId: petugas.id,
        rt: "001",
        rw: "002",
        kelurahan: "Kelurahan Uji",
        kecamatan: "Kecamatan Uji",
        city: "Kota Uji",
      },
    });

    const response = await GET(
      new Request(`http://localhost/api/v1/reports/${registrationNumber}`),
      context
    );

    expect(response.status).toBe(200);
  });

  it("RTRW tanpa wilayah tugas tidak dapat membaca pengajuan", async () => {
    mockedAmbilSesi.mockResolvedValue(petugas);
    const response = await GET(
      new Request(`http://localhost/api/v1/reports/${registrationNumber}`),
      context
    );

    expect(response.status).toBe(403);
  });

  it("RTRW tidak dapat membaca pengajuan dari wilayah lain", async () => {
    mockedAmbilSesi.mockResolvedValue(petugas);
    await prisma.petugasWilayah.create({
      data: {
        userId: petugas.id,
        rt: "999",
        rw: "002",
        kelurahan: "Kelurahan Uji",
        kecamatan: "Kecamatan Uji",
        city: "Kota Uji",
      },
    });

    const response = await GET(
      new Request(`http://localhost/api/v1/reports/${registrationNumber}`),
      context
    );

    expect(response.status).toBe(404);
  });

  it("GET returns the report by registration number", async () => {
    const response = await GET(
      new Request(`http://localhost/api/v1/reports/${registrationNumber}`),
      context
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.report.id).toBe(registrationNumber);
  });

  it("GET returns 404 for a missing report", async () => {
    const response = await GET(
      new Request("http://localhost/api/v1/reports/not-found"),
      { params: Promise.resolve({ registrationNumber: "not-found" }) }
    );

    expect(response.status).toBe(404);
    expect(response.headers.get("Content-Type")).toContain(
      "application/problem+json"
    );
  });

  it("PATCH updates the report and revalidates the cache tag", async () => {
    await prisma.deathReport.update({
      where: { registrationNumber },
      data: { status: "PROCESSING_DUKCAPIL" },
    });
    const response = await PATCH(
      new Request(`http://localhost/api/v1/reports/${registrationNumber}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "CERTIFICATE_ISSUED" }),
      }),
      context
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.report.status).toBe("CERTIFICATE_ISSUED");
    expect(mockedRevalidateTag).toHaveBeenCalledWith("DeathReport", "max");
  });

  it("PATCH returns 422 and does not revalidate for an invalid status", async () => {
    const response = await PATCH(
      new Request(`http://localhost/api/v1/reports/${registrationNumber}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "UNKNOWN" }),
      }),
      context
    );

    expect(response.status).toBe(422);
    expect(response.headers.get("Content-Type")).toContain(
      "application/problem+json"
    );
    expect(mockedRevalidateTag).not.toHaveBeenCalled();
  });

  it("DELETE returns 204 and the deleted report is then 404", async () => {
    const deletion = await DELETE(
      new Request(`http://localhost/api/v1/reports/${registrationNumber}`, {
        method: "DELETE",
      }),
      context
    );

    expect(deletion.status).toBe(204);
    expect(await deletion.text()).toBe("");
    expect(mockedRevalidateTag).toHaveBeenCalledWith("DeathReport", "max");

    const lookup = await GET(
      new Request(`http://localhost/api/v1/reports/${registrationNumber}`),
      context
    );
    expect(lookup.status).toBe(404);
  });

  it("DELETE returns 404 for a missing report", async () => {
    const response = await DELETE(
      new Request("http://localhost/api/v1/reports/not-found", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ registrationNumber: "not-found" }) }
    );

    expect(response.status).toBe(404);
    expect(response.headers.get("Content-Type")).toContain(
      "application/problem+json"
    );
    expect(mockedRevalidateTag).not.toHaveBeenCalled();
  });

  it("PENGGUNA tidak dapat menghapus pengajuan milik akun lain", async () => {
    mockedAmbilSesi.mockResolvedValue(warga);
    const response = await DELETE(
      new Request(`http://localhost/api/v1/reports/${registrationNumber}`, {
        method: "DELETE",
      }),
      context
    );

    expect(response.status).toBe(404);
    expect(
      await prisma.deathReport.findUnique({ where: { registrationNumber } })
    ).not.toBeNull();
  });
});
