import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const prisma = require("../../../backend/src/config/prisma.js");

const backupPath = path.resolve(process.cwd(), ".lab/backup-surkem-t3.json");

async function main() {
  const t0 = performance.now();
  const reports = await prisma.deathReport.findMany({
    where: { registrationNumber: { startsWith: "SRK-ANI-2026-" } },
    orderBy: { registrationNumber: "asc" },
  });
  const backupJson = JSON.stringify(reports, null, 2);
  fs.mkdirSync(path.dirname(backupPath), { recursive: true });
  fs.writeFileSync(backupPath, backupJson, "utf8");
  const checksum = createHash("sha256").update(backupJson).digest("hex");
  const tBackupMs = Math.round(performance.now() - t0);

  // Simulasi penghapusan 1 record uji lalu pemulihan dari berkas backup
  const target = reports[0];
  if (!target) {
    throw new Error("Data sintetis SRK-ANI-2026-* tidak ditemukan.");
  }

  const tRestoreStart = performance.now();
  await prisma.deathReport.delete({
    where: { registrationNumber: target.registrationNumber },
  });

  const parsed = JSON.parse(fs.readFileSync(backupPath, "utf8"));
  const parsedChecksum = createHash("sha256")
    .update(fs.readFileSync(backupPath, "utf8"))
    .digest("hex");
  if (parsedChecksum !== checksum) {
    throw new Error("Checksum backup tidak cocok!");
  }

  const recordToRestore = parsed.find(
    (r) => r.registrationNumber === target.registrationNumber
  );
  await prisma.deathReport.create({
    data: recordToRestore,
  });

  const verified = await prisma.deathReport.findUnique({
    where: { registrationNumber: target.registrationNumber },
    select: { registrationNumber: true, status: true },
  });
  const tRestoreMs = Math.round(performance.now() - tRestoreStart);

  console.log(
    JSON.stringify({
      backupRecords: reports.length,
      backupTimeMs: tBackupMs,
      restoreTimeMs: tRestoreMs,
      checksumSha256: checksum,
      restoredRecord: verified,
    })
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
