import { beforeEach, describe, expect, it, vi } from "vitest";

const authApi = vi.hoisted(() => ({
  signUpEmail: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  auth: { api: { signUpEmail: authApi.signUpEmail } },
}));
vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers()),
}));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
}));

import { daftar } from "@/app/(auth)/actions";

beforeEach(() => {
  authApi.signUpEmail.mockReset().mockResolvedValue({});
});

describe("aksi pendaftaran", () => {
  it("mengabaikan role yang dikirim dari form", async () => {
    const formData = new FormData();
    formData.set("name", "Warga Uji");
    formData.set("email", "warga@example.test");
    formData.set("password", "kata-sandi-uji");
    formData.set("role", "ADMIN");

    await daftar({}, formData);

    expect(authApi.signUpEmail).toHaveBeenCalledOnce();
    expect(authApi.signUpEmail.mock.calls[0]?.[0]?.body).toEqual({
      name: "Warga Uji",
      email: "warga@example.test",
      password: "kata-sandi-uji",
    });
  });
});
