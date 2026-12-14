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
import { getDaftarSurat } from "@/lib/data";
import { GET, POST } from "@/app/api/v1/reports/route";
import prisma from "../../backend/src/config/prisma";
import {
  resetDeathReports,
  validCreateReportPayload,
} from "./death-report-fixture";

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

beforeEach(async () => {
  mockedRevalidateTag.mockClear();
  mockedAmbilSesi.mockResolvedValue(admin);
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
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("/api/v1/reports", () => {
  it("public status data contains no report or reporter personal details", async () => {
    const [status] = await getDaftarSurat();

    expect(status).toEqual({
      noRegis: "SRK-20261016-ABCDEF",
      statusVerifikasi: "AWAITING_RTRW_APPROVAL",
      tanggalPengajuan: expect.any(String),
    });
  });

  it("GET requires an authenticated Better Auth session", async () => {
    mockedAmbilSesi.mockResolvedValue(null);
    const response = await GET(
      new Request("http://localhost/api/v1/reports")
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("Content-Type")).toContain(
      "application/problem+json"
    );
  });

  it("GET returns the seeded report and pagination", async () => {
    const response = await GET(
      new Request("http://localhost/api/v1/reports")
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.reports).toHaveLength(1);
    expect(body.reports[0].id).toBe("SRK-20261016-ABCDEF");
    expect(body.pagination).toMatchObject({ page: 1, total: 1 });
  });

  it("POST creates a report and includes the resource Location", async () => {
    mockedAmbilSesi.mockResolvedValue(warga);
    const response = await POST(
      new Request("http://localhost/api/v1/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...validCreateReportPayload(),
          pemilikId: "attacker-controlled",
          role: "ADMIN",
        }),
      })
    );
    const location = response.headers.get("Location");

    expect(response.status).toBe(201);
    expect(location).toMatch(
      /^http:\/\/localhost\/api\/v1\/reports\/SRK-\d{8}-[A-F0-9]{6}$/
    );
    const registrationNumber = location?.split("/").at(-1);
    const created = registrationNumber
      ? await prisma.deathReport.findUnique({ where: { registrationNumber } })
      : null;
    expect(created?.pemilikId).toBe(warga.id);
    expect(mockedRevalidateTag).toHaveBeenCalledWith("DeathReport", "max");
  });

  it("POST returns Problem Details for malformed JSON", async () => {
    mockedAmbilSesi.mockResolvedValue(warga);
    const response = await POST(
      new Request("http://localhost/api/v1/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{",
      })
    );

    expect(response.status).toBe(400);
    expect(response.headers.get("Content-Type")).toContain(
      "application/problem+json"
    );
    expect(mockedRevalidateTag).not.toHaveBeenCalled();
  });

  it("POST returns 422 when a required field is empty", async () => {
    mockedAmbilSesi.mockResolvedValue(warga);
    const payload = {
      ...validCreateReportPayload(),
      deceasedName: "",
    };
    const response = await POST(
      new Request("http://localhost/api/v1/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
    );

    expect(response.status).toBe(422);
    expect(response.headers.get("Content-Type")).toContain(
      "application/problem+json"
    );
    expect(mockedRevalidateTag).not.toHaveBeenCalled();
  });

  it("POST returns 422 when an enum value is invalid", async () => {
    mockedAmbilSesi.mockResolvedValue(warga);
    const payload = {
      ...validCreateReportPayload(),
      gender: "Tidak diketahui",
    };
    const response = await POST(
      new Request("http://localhost/api/v1/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
    );

    expect(response.status).toBe(422);
    expect(response.headers.get("Content-Type")).toContain(
      "application/problem+json"
    );
    expect(mockedRevalidateTag).not.toHaveBeenCalled();
  });

  it("GET returns 400 for unrecognized query parameters", async () => {
    const response = await GET(
      new Request("http://localhost/api/v1/reports?unexpected=true")
    );

    expect(response.status).toBe(400);
    expect(response.headers.get("Content-Type")).toContain(
      "application/problem+json"
    );
  });
});
