import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/dal", () => ({ ambilSesi: vi.fn() }));

import { GET } from "@/app/api/v1/pengguna/route";
import { ambilSesi } from "@/lib/dal";
import prisma from "../../backend/src/config/prisma";

const mockedAmbilSesi = vi.mocked(ambilSesi);
const pengguna = {
  id: "warga-test",
  email: "warga@example.test",
  nama: "Warga Uji",
  peran: "PENGGUNA" as const,
};
const admin = {
  id: "admin-test",
  email: "admin@example.test",
  nama: "Admin Uji",
  peran: "ADMIN" as const,
};

afterAll(async () => {
  await prisma.$disconnect();
});

describe("/api/v1/pengguna", () => {
  it("menolak tamu", async () => {
    mockedAmbilSesi.mockResolvedValue(null);
    const response = await GET(new Request("http://localhost/api/v1/pengguna"));

    expect(response.status).toBe(401);
  });

  it("membatasi daftar akun untuk ADMIN", async () => {
    mockedAmbilSesi.mockResolvedValue(pengguna);
    const response = await GET(new Request("http://localhost/api/v1/pengguna"));

    expect(response.status).toBe(403);
  });

  it("mengizinkan ADMIN dan hanya mengembalikan DTO akun", async () => {
    mockedAmbilSesi.mockResolvedValue(admin);
    const response = await GET(new Request("http://localhost/api/v1/pengguna"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.users).toBeInstanceOf(Array);
    expect(body.users.every(
      (user: Record<string, unknown>) =>
        Object.keys(user).sort().join(",") === "email,id,name,role"
    )).toBe(true);
  });
});
