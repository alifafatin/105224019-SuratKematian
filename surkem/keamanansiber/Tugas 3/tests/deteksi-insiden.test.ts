import { describe, expect, it } from "vitest";
import {
  evaluasiLogKeamanan,
  type LogKejadian,
} from "../src/deteksi-serangan";

describe("Keamanan Siber Tugas 3 Bagian B — Deteksi Serangan & Analisis Alert", () => {
  it("Skenario 1: Mendeteksi Brute-Force Login (RULE-01) sebagai TRUE_POSITIVE", () => {
    const logs: LogKejadian[] = Array.from({ length: 6 }, (_, i) => ({
      waktu: `2026-12-20T14:15:2${i}.000Z`,
      kejadian: "login_gagal",
      rute: "/api/auth/sign-in/email",
      status: i < 5 ? 401 : 429,
      email: "ani@contoh.test",
    }));

    const alerts = evaluasiLogKeamanan(logs);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].ruleId).toBe("RULE-01");
    expect(alerts[0].klasifikasi).toBe("TRUE_POSITIVE");
    expect(alerts[0].jumlahKejadian).toBe(6);
  });

  it("Skenario 2: Mendeteksi IDOR Probe berulang (RULE-02) sebagai TRUE_POSITIVE", () => {
    const logs: LogKejadian[] = [
      {
        waktu: "2026-12-20T14:17:10.000Z",
        kejadian: "akses_ditolak",
        rute: "PATCH /api/v1/reports/[registrationNumber]",
        status: 404,
        userId: "8iKnog4yofezjtoB4lX22p4wi88EmhIO",
      },
      {
        waktu: "2026-12-20T14:17:15.000Z",
        kejadian: "akses_ditolak",
        rute: "PATCH /api/v1/reports/[registrationNumber]",
        status: 404,
        userId: "8iKnog4yofezjtoB4lX22p4wi88EmhIO",
      },
    ];

    const alerts = evaluasiLogKeamanan(logs);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].ruleId).toBe("RULE-02");
    expect(alerts[0].klasifikasi).toBe("TRUE_POSITIVE");
  });

  it("Skenario 3: Mendeteksi percobaan SQL Injection (RULE-03) dengan tingkat CRITICAL", () => {
    const logs: LogKejadian[] = [
      {
        waktu: "2026-12-20T14:18:00.000Z",
        kejadian: "pencarian_api",
        rute: "GET /api/v1/reports",
        userId: "eKcY9vF8KsYTanjCB6iN8mIg2yU2CcHQ",
        query: "%' OR 1=1-- ",
      },
    ];

    const alerts = evaluasiLogKeamanan(logs);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].ruleId).toBe("RULE-03");
    expect(alerts[0].tingkat).toBe("CRITICAL");
    expect(alerts[0].klasifikasi).toBe("TRUE_POSITIVE");
  });

  it("Skenario 4: Memilah 1x salah ketik password lalu berhasil sebagai FALSE_POSITIVE", () => {
    const logs: LogKejadian[] = [
      {
        waktu: "2026-12-20T14:20:00.000Z",
        kejadian: "login_gagal",
        rute: "/api/auth/sign-in/email",
        status: 401,
        email: "budi@contoh.test",
      },
      {
        waktu: "2026-12-20T14:20:08.000Z",
        kejadian: "login_berhasil",
        rute: "/api/auth/sign-in/email",
        status: 200,
        email: "budi@contoh.test",
      },
    ];

    const alerts = evaluasiLogKeamanan(logs);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].klasifikasi).toBe("FALSE_POSITIVE");
  });
});
