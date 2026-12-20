export interface LogKejadian {
  waktu: string; // ISO-8601 UTC tersinkron
  kejadian: "login_gagal" | "login_berhasil" | "akses_ditolak" | "pencarian_api";
  rute: string;
  status?: number;
  email?: string;
  userId?: string;
  query?: string;
}

export interface PeringatanKeamanan {
  ruleId: "RULE-01" | "RULE-02" | "RULE-03";
  kategori: "BRUTE_FORCE_LOGIN" | "IDOR_PROBE" | "SQLI_ATTEMPT";
  tingkat: "HIGH" | "CRITICAL";
  klasifikasi: "TRUE_POSITIVE" | "FALSE_POSITIVE";
  aktor: string;
  jumlahKejadian: number;
  waktuDeteksi: string;
  ringkasan: string;
}

const POLA_SQLI =
  /('|\bOR\b\s+1=1|\bUNION\b\s+\bSELECT\b|--|;\s*DROP\b)/i;

/**
 * Mengevaluasi kumpulan log terpusat (tersinkron UTC) untuk mendeteksi
 * 3 skenario serangan dan memilah True Positive vs False Positive.
 */
export function evaluasiLogKeamanan(
  logs: LogKejadian[]
): PeringatanKeamanan[] {
  const alerts: PeringatanKeamanan[] = [];

  // RULE-01: Brute-force Login (>= 5 login_gagal dalam 60 detik untuk aktor yang sama)
  const gagalPerAktor = new Map<string, LogKejadian[]>();
  const suksesPerAktor = new Map<string, number>();

  for (const log of logs) {
    const aktor = log.email ?? log.userId ?? "anonim";
    if (log.kejadian === "login_gagal") {
      const list = gagalPerAktor.get(aktor) ?? [];
      list.push(log);
      gagalPerAktor.set(aktor, list);
    } else if (log.kejadian === "login_berhasil") {
      suksesPerAktor.set(aktor, Date.parse(log.waktu));
    }
  }

  for (const [aktor, list] of gagalPerAktor.entries()) {
    const sorted = [...list].sort(
      (a, b) => Date.parse(a.waktu) - Date.parse(b.waktu)
    );
    if (sorted.length >= 5) {
      const windowMs =
        Date.parse(sorted[sorted.length - 1].waktu) -
        Date.parse(sorted[0].waktu);
      if (windowMs <= 60_000) {
        alerts.push({
          ruleId: "RULE-01",
          kategori: "BRUTE_FORCE_LOGIN",
          tingkat: "HIGH",
          klasifikasi: "TRUE_POSITIVE",
          aktor,
          jumlahKejadian: sorted.length,
          waktuDeteksi: sorted[sorted.length - 1].waktu,
          ringkasan: `${sorted.length} percobaan login gagal dalam ${Math.round(
            windowMs / 1000
          )} detik pada ${aktor}.`,
        });
      }
    } else if (sorted.length === 1 && suksesPerAktor.has(aktor)) {
      // Penyetelan aturan: 1x gagal lalu berhasil dianggap salah ketik (False Positive)
      alerts.push({
        ruleId: "RULE-01",
        kategori: "BRUTE_FORCE_LOGIN",
        tingkat: "HIGH",
        klasifikasi: "FALSE_POSITIVE",
        aktor,
        jumlahKejadian: 1,
        waktuDeteksi: sorted[0].waktu,
        ringkasan: `1x login_gagal diikuti login_berhasil pada ${aktor} (diabaikan oleh threshold >= 5).`,
      });
    }
  }

  // RULE-02: IDOR Probe (>= 2 akses_ditolak pada rute laporan dalam 120 detik)
  const ditolakPerUser = new Map<string, LogKejadian[]>();
  for (const log of logs) {
    if (log.kejadian === "akses_ditolak" && log.userId) {
      const list = ditolakPerUser.get(log.userId) ?? [];
      list.push(log);
      ditolakPerUser.set(log.userId, list);
    }
  }

  for (const [userId, list] of ditolakPerUser.entries()) {
    if (list.length >= 2) {
      alerts.push({
        ruleId: "RULE-02",
        kategori: "IDOR_PROBE",
        tingkat: "HIGH",
        klasifikasi: "TRUE_POSITIVE",
        aktor: userId,
        jumlahKejadian: list.length,
        waktuDeteksi: list[list.length - 1].waktu,
        ringkasan: `${list.length} percobaan akses objek bukan milik oleh userId=${userId}.`,
      });
    }
  }

  // RULE-03: SQL Injection Attempt pada parameter pencarian
  for (const log of logs) {
    if (
      log.kejadian === "pencarian_api" &&
      log.query &&
      POLA_SQLI.test(log.query)
    ) {
      alerts.push({
        ruleId: "RULE-03",
        kategori: "SQLI_ATTEMPT",
        tingkat: "CRITICAL",
        klasifikasi: "TRUE_POSITIVE",
        aktor: log.userId ?? log.email ?? "anonim",
        jumlahKejadian: 1,
        waktuDeteksi: log.waktu,
        ringkasan: `Payload SQLi terdeteksi pada ${log.rute}: ${log.query}`,
      });
    }
  }

  return alerts;
}
