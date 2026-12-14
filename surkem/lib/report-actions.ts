'use server';

import { z } from 'zod';
import type { CertificateStatus, DeathReport } from '@/types';
import { ambilSesi } from '@/lib/dal';
import { boleh } from '@/lib/otorisasi';
import {
  buatPengajuanUntuk,
  cakupanDataPengajuan,
  daftarPengajuanLengkapUntuk,
  hapusPengajuanUntuk,
} from '@/lib/layanan/death-report';
import prisma from '../backend/src/config/prisma';
import { toDeathReport } from '@/lib/api/death-report';
import {
  createDeathReportSchema,
  type CreateDeathReportInput,
} from '@/lib/schemas/death-report-api';

const updateSchema = z.object({
  status: z.enum([
    'DRAFT_ENCRYPTED',
    'AWAITING_RTRW_APPROVAL',
    'ED25519_SIGNED',
    'PROCESSING_DUKCAPIL',
    'CERTIFICATE_ISSUED',
  ]),
  rtRwSignature: z
    .object({
      algorithm: z.literal('Ed25519'),
      signerName: z.string(),
      signerRole: z.enum(['Ketua RT', 'Ketua RW', 'Petugas Dukcapil']),
      signatureHex: z.string(),
      publicKey: z.string(),
      timestamp: z.string(),
      verified: z.boolean(),
    })
    .optional(),
  dukcapilIssuance: z
    .object({
      issuedAt: z.string(),
      officerName: z.string(),
      officerNip: z.string(),
      certificateNumber: z.string(),
      qrValidationUrl: z.string(),
      pbkdf2Salt: z.string(),
      pbkdf2Iterations: z.number(),
    })
    .optional(),
  notes: z.string().max(1000).optional(),
});

type ActionResult<T> = {
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string>;
};

export async function saveDeathReport(
  input: CreateDeathReportInput
): Promise<ActionResult<DeathReport>> {
  const pengguna = await ambilSesi();
  if (!pengguna) return { error: 'Silakan masuk untuk mengirim pengajuan.' };
  if (!boleh(pengguna, 'pengajuan:buat')) {
    return { error: 'Akun ini tidak memiliki izin untuk mengirim pengajuan.' };
  }

  const parsedInput = createDeathReportSchema.safeParse(input);
  if (!parsedInput.success) {
    return {
      error: 'Periksa kembali data pada field yang ditandai.',
      fieldErrors: Object.fromEntries(
        parsedInput.error.issues.map((issue) => [
          issue.path[0] === 'documentNames'
            ? 'documents'
            : String(issue.path[0] || 'form'),
          issue.message,
        ])
      ),
    };
  }

  try {
    return { data: await buatPengajuanUntuk(pengguna, parsedInput.data) };
  } catch (error) {
    console.error('Gagal menyimpan pengajuan melalui Server Action:', error);
    return { error: 'Pengajuan gagal disimpan. Coba lagi nanti.' };
  }
}

export async function loadDeathReports(): Promise<ActionResult<DeathReport[]>> {
  const pengguna = await ambilSesi();
  if (!pengguna) return { error: 'Sesi tidak valid.' };
  if (!boleh(pengguna, 'pengajuan:lihat')) {
    return { error: 'Akun ini tidak memiliki izin untuk melihat pengajuan.' };
  }

  try {
    const reports = await daftarPengajuanLengkapUntuk(pengguna);
    if (!reports) return { error: 'Akun RT/RW belum memiliki wilayah tugas.' };
    return { data: reports };
  } catch (error) {
    console.error('Gagal memuat daftar pengajuan melalui Server Action:', error);
    return { error: 'Database sedang tidak dapat dihubungi.' };
  }
}

export async function updateDeathReport(
  id: string,
  input: {
    status: CertificateStatus;
    rtRwSignature?: DeathReport['rtRwSignature'];
    dukcapilIssuance?: DeathReport['dukcapilIssuance'];
    notes?: string;
  }
): Promise<ActionResult<DeathReport>> {
  const pengguna = await ambilSesi();
  if (!pengguna) return { error: 'Sesi tidak valid.' };
  const isRTRW = boleh(pengguna, 'pengajuan:verifikasi');
  const isAdmin = boleh(pengguna, 'pengajuan:terbitkan');
  if (!isRTRW && !isAdmin) {
    return { error: 'Akun ini tidak memiliki izin untuk mengubah pengajuan.' };
  }

  const parsedInput = updateSchema.safeParse(input);
  if (!parsedInput.success) return { error: 'Perubahan data pengajuan tidak valid.' };

  try {
    const cakupan = await cakupanDataPengajuan(pengguna);
    if (!cakupan) return { error: 'Akun RT/RW belum memiliki wilayah tugas.' };
    const existing = await prisma.deathReport.findFirst({
      where: { registrationNumber: id, ...cakupan },
      select: { id: true, status: true },
    });
    if (!existing) return { error: 'Pengajuan tidak ditemukan di database.' };
    if (
      (isRTRW && parsedInput.data.status !== 'ED25519_SIGNED') ||
      (isAdmin && parsedInput.data.status !== 'CERTIFICATE_ISSUED')
    ) {
      return { error: 'Akun ini tidak dapat melakukan perubahan status tersebut.' };
    }
    if (
      (isRTRW &&
        existing.status !== 'AWAITING_RTRW_APPROVAL' &&
        existing.status !== 'DRAFT_ENCRYPTED') ||
      (isAdmin &&
        existing.status !== 'ED25519_SIGNED' &&
        existing.status !== 'PROCESSING_DUKCAPIL')
    ) {
      return { error: 'Status pengajuan belum mengizinkan tindakan tersebut.' };
    }

    const updated = await prisma.deathReport.update({
      where: { id: existing.id },
      data: parsedInput.data,
    });
    return { data: toDeathReport(updated) };
  } catch (error) {
    console.error('Gagal memperbarui pengajuan melalui Server Action:', error);
    return { error: 'Perubahan status gagal disimpan.' };
  }
}

export async function deleteDeathReport(id: string): Promise<ActionResult<true>> {
  const pengguna = await ambilSesi();
  if (!pengguna) return { error: 'Sesi tidak valid.' };
  if (
    !boleh(pengguna, 'pengajuan:hapus-milik') &&
    !boleh(pengguna, 'pengajuan:hapus-semua')
  ) {
    return { error: 'Akun ini tidak memiliki izin untuk menghapus pengajuan.' };
  }

  const parsedId = z.string().trim().min(1).max(100).safeParse(id);
  if (!parsedId.success) return { error: 'Nomor registrasi tidak valid.' };

  try {
    const deleted = await hapusPengajuanUntuk(pengguna, parsedId.data);
    if (!deleted) {
      return { error: 'Pengajuan tidak ditemukan di database.' };
    }
    return { data: true };
  } catch (error) {
    console.error('Gagal menghapus pengajuan melalui Server Action:', error);
    return { error: 'Pengajuan gagal dihapus.' };
  }
}
