import "server-only";

import { randomUUID } from "node:crypto";
import prisma from "../../backend/src/config/prisma";
import { encryptSensitiveValue } from "../../backend/src/security/sensitive-data";
import { toDeathReport } from "@/lib/api/death-report";
import type { Pengguna } from "@/lib/otorisasi";
import type { CreateDeathReportInput } from "@/lib/schemas/death-report-api";

export async function cakupanDataPengajuan(pengguna: Pengguna) {
  if (pengguna.peran === "ADMIN") return {};
  if (pengguna.peran === "PENGGUNA") return { pemilikId: pengguna.id };

  const wilayah = await prisma.petugasWilayah.findUnique({
    where: { userId: pengguna.id },
    select: {
      rt: true,
      rw: true,
      kelurahan: true,
      kecamatan: true,
      city: true,
    },
  });

  return wilayah ?? null;
}

export async function daftarPengajuanUntuk(pengguna: Pengguna) {
  const cakupan = await cakupanDataPengajuan(pengguna);
  if (!cakupan) return null;

  return prisma.deathReport.findMany({
    where: cakupan,
    select: {
      registrationNumber: true,
      status: true,
      submittedAt: true,
    },
    orderBy: { submittedAt: "desc" },
  });
}

export async function daftarPengajuanLengkapUntuk(pengguna: Pengguna) {
  const cakupan = await cakupanDataPengajuan(pengguna);
  if (!cakupan) return null;

  const rows = await prisma.deathReport.findMany({
    where: cakupan,
    orderBy: { submittedAt: "desc" },
  });
  return rows.map(toDeathReport);
}

export async function cariPengajuanUntuk(
  pengguna: Pengguna,
  registrationNumber: string
) {
  const cakupan = await cakupanDataPengajuan(pengguna);
  if (!cakupan) return null;

  const row = await prisma.deathReport.findFirst({
    where: {
      registrationNumber,
      ...cakupan,
    },
  });
  return row ? toDeathReport(row) : null;
}

export async function buatPengajuanUntuk(
  pengguna: Pengguna,
  input: CreateDeathReportInput
) {
  const id = randomUUID();
  const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const registrationNumber = `SRK-${dateStamp}-${id.slice(0, 6).toUpperCase()}`;
  const { consent: _consent, ...reportData } = input;
  const reporterProfile =
    input.authMethod === "whatsapp"
      ? await prisma.wargaProfile.findUnique({
          where: { phone: input.reporterContact.replace(/\D/g, "") },
          select: { id: true },
        })
      : null;

  const row = await prisma.deathReport.create({
    data: {
      id,
      registrationNumber,
      ...reportData,
      pemilikId: pengguna.id,
      reporterNik: input.reporterNik
        ? encryptSensitiveValue(input.reporterNik, "DeathReport.reporterNik")
        : null,
      deceasedNik: encryptSensitiveValue(input.deceasedNik, "DeathReport.deceasedNik"),
      dateOfBirth: input.dateOfBirth || null,
      reporterProfileId: reporterProfile?.id,
    },
  });

  return toDeathReport(row);
}

export async function hapusPengajuanUntuk(
  pengguna: Pengguna,
  registrationNumber: string
) {
  const cakupan = await cakupanDataPengajuan(pengguna);
  if (!cakupan) return false;

  const result = await prisma.deathReport.deleteMany({
    where: { registrationNumber, ...cakupan },
  });
  return result.count > 0;
}

export async function cariPengajuanAman(pengguna: Pengguna, q: string) {
  const cakupan = await cakupanDataPengajuan(pengguna);
  if (!cakupan) return null;

  const rows = await prisma.deathReport.findMany({
    where: {
      ...cakupan,
      OR: [
        { deceasedName: { contains: q, mode: "insensitive" } },
        { registrationNumber: { contains: q, mode: "insensitive" } },
      ],
    },
    orderBy: { submittedAt: "desc" },
    take: 50,
  });
  return rows.map(toDeathReport);
}
