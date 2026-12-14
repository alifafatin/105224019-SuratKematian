import "server-only";

import prisma from "../backend/src/config/prisma";
import { z } from "zod";

const reportStatusSchema = z.enum([
  "DRAFT_ENCRYPTED",
  "AWAITING_RTRW_APPROVAL",
  "ED25519_SIGNED",
  "PROCESSING_DUKCAPIL",
  "CERTIFICATE_ISSUED",
]);

export type PublicDeathReportStatus = {
  noRegis: string;
  statusVerifikasi: z.infer<typeof reportStatusSchema>;
  tanggalPengajuan: string;
};

function toPublicStatus(row: {
  registrationNumber: string;
  status: string;
  submittedAt: Date;
}): PublicDeathReportStatus {
  return {
    noRegis: row.registrationNumber,
    statusVerifikasi: reportStatusSchema.parse(row.status),
    tanggalPengajuan: row.submittedAt.toISOString(),
  };
}

export async function getDaftarSurat(): Promise<PublicDeathReportStatus[]> {
  const rows = await prisma.deathReport.findMany({
    select: {
      registrationNumber: true,
      status: true,
      submittedAt: true,
    },
    orderBy: { submittedAt: "desc" },
  });

  return rows.map(toPublicStatus);
}

export async function findSuratByNoRegis(
  registrationNumber: string
): Promise<PublicDeathReportStatus | null> {
  const row = await prisma.deathReport.findUnique({
    where: { registrationNumber },
    select: {
      registrationNumber: true,
      status: true,
      submittedAt: true,
    },
  });

  return row ? toPublicStatus(row) : null;
}
