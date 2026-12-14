import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: vi.fn(async () =>
    new Headers({ cookie: "better-auth.session_token=not-a-valid-session" })
  ),
}));

import { ambilSesi } from "@/lib/dal";

describe("DAL autentikasi", () => {
  it("tidak menerima cookie sesi palsu sebagai identitas", async () => {
    await expect(ambilSesi()).resolves.toBeNull();
  });
});
