import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { toDeathReport } from '@/lib/api/death-report';
import prisma from '../../../../../backend/src/config/prisma';
import {
  createProblemDetails,
  validationErrors,
} from '../../../../../backend/src/http/problem-details';
import { ambilSesi } from '@/lib/dal';
import { boleh } from '@/lib/otorisasi';
import { cakupanDataPengajuan } from '@/lib/layanan/death-report';
import { catatKejadian } from '@/lib/log';

const reportStatuses = [
  'DRAFT_ENCRYPTED',
  'AWAITING_RTRW_APPROVAL',
  'ED25519_SIGNED',
  'PROCESSING_DUKCAPIL',
  'CERTIFICATE_ISSUED',
] as const;

const registrationNumberSchema = z.string().trim().min(1).max(100);

const updateReportSchema = z.strictObject({
  status: z.enum(reportStatuses).optional(),
  rtRwSignature: z.record(z.string(), z.json()).optional(),
  dukcapilIssuance: z.record(z.string(), z.json()).optional(),
  notes: z.string().trim().max(1000).optional(),
}).refine((data) => Object.keys(data).length > 0, {
  message: 'Minimal satu field perubahan harus dikirim.',
});

type RouteContext = {
  params: Promise<{ registrationNumber: string }>;
};

function problemResponse(
  request: Request,
  status: number,
  title: string,
  detail: string,
  errors?: Array<{ pointer: string; detail: string }>
) {
  const url = new URL(request.url);
  return Response.json(
    createProblemDetails({
      status,
      title,
      detail,
      instance: `${url.pathname}${url.search}`,
      errors,
    }),
    {
      status,
      headers: { 'Content-Type': 'application/problem+json' },
    }
  );
}

function isPrismaError(error: unknown, code: string): boolean {
  return Boolean(
    error &&
    typeof error === 'object' &&
    'code' in error &&
    error.code === code
  );
}

export async function GET(request: Request, { params }: RouteContext) {
  const pengguna = await ambilSesi();
  if (!pengguna) {
    return problemResponse(request, 401, 'Unauthorized', 'Authentication is required.');
  }
  if (!boleh(pengguna, 'pengajuan:lihat')) {
    return problemResponse(request, 403, 'Forbidden', 'You cannot view death reports.');
  }

  const { registrationNumber } = await params;
  const id = registrationNumberSchema.safeParse(registrationNumber);
  if (!id.success) {
    return problemResponse(
      request,
      400,
      'Bad Request',
      'The registration number is invalid.',
      validationErrors(id.error, 'path')
    );
  }

  try {
    const cakupan = await cakupanDataPengajuan(pengguna);
    if (!cakupan) {
      return problemResponse(request, 403, 'Forbidden', 'No officer territory is assigned to this account.');
    }
    const row = await prisma.deathReport.findFirst({
      where: { registrationNumber: id.data, ...cakupan },
    });
    if (!row) {
      return problemResponse(
        request,
        404,
        'Not Found',
        'The report was not found.'
      );
    }
    return Response.json({ report: toDeathReport(row) });
  } catch (error) {
    console.error('Failed to load death report from Next.js API:', error);
    return problemResponse(
      request,
      500,
      'Internal Server Error',
      'The report could not be loaded.'
    );
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const pengguna = await ambilSesi();
  if (!pengguna) {
    return problemResponse(request, 401, 'Unauthorized', 'Authentication is required.');
  }
  if (!boleh(pengguna, 'pengajuan:lihat')) {
    return problemResponse(request, 403, 'Forbidden', 'You cannot update death reports.');
  }

  const { registrationNumber } = await params;
  const id = registrationNumberSchema.safeParse(registrationNumber);
  if (!id.success) {
    return problemResponse(
      request,
      400,
      'Bad Request',
      'The registration number is invalid.',
      validationErrors(id.error, 'path')
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return problemResponse(
      request,
      400,
      'Bad Request',
      'The request body is not valid JSON.'
    );
  }

  const input = updateReportSchema.safeParse(body);
  if (!input.success) {
    return problemResponse(
      request,
      422,
      'Unprocessable Content',
      'The request body contains invalid report data.',
      validationErrors(input.error, 'body')
    );
  }

  const isRTRW = boleh(pengguna, 'pengajuan:verifikasi');
  const isAdmin = boleh(pengguna, 'pengajuan:terbitkan');
  const isPengguna = pengguna.peran === 'PENGGUNA';

  if (
    isPengguna &&
    (input.data.status !== undefined ||
      input.data.rtRwSignature !== undefined ||
      input.data.dukcapilIssuance !== undefined)
  ) {
    return problemResponse(request, 403, 'Forbidden', 'This role cannot perform the requested report transition.');
  }
  if (
    (isRTRW && input.data.status !== 'ED25519_SIGNED') ||
    (isAdmin && input.data.status !== undefined && input.data.status !== 'CERTIFICATE_ISSUED')
  ) {
    return problemResponse(request, 403, 'Forbidden', 'This role cannot perform the requested report transition.');
  }

  try {
    const cakupan = await cakupanDataPengajuan(pengguna);
    if (!cakupan) {
      return problemResponse(request, 403, 'Forbidden', 'No officer territory is assigned to this account.');
    }

    const updated = await prisma.deathReport.updateMany({
      where: { registrationNumber: id.data, ...cakupan },
      data: input.data,
    });
    if (updated.count === 0) {
      catatKejadian('akses_ditolak', {
        userId: pengguna.id,
        registrationNumber: id.data,
        rute: 'PATCH /api/v1/reports/[registrationNumber]',
      });
      return problemResponse(request, 404, 'Not Found', 'The report was not found.');
    }

    const row = await prisma.deathReport.findFirst({
      where: { registrationNumber: id.data, ...cakupan },
    });
    if (!row) {
      return problemResponse(request, 404, 'Not Found', 'The report was not found.');
    }
    revalidateTag('DeathReport', 'max');
    return Response.json({ report: toDeathReport(row) });
  } catch (error) {
    if (isPrismaError(error, 'P2025')) {
      return problemResponse(
        request,
        404,
        'Not Found',
        'The report was not found.'
      );
    }
    console.error('Failed to update death report from Next.js API:', error);
    return problemResponse(
      request,
      500,
      'Internal Server Error',
      'The report could not be updated.'
    );
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  const pengguna = await ambilSesi();
  if (!pengguna) {
    return problemResponse(request, 401, 'Unauthorized', 'Authentication is required.');
  }
  const isAdmin = boleh(pengguna, 'pengajuan:terbitkan');
  if (!isAdmin && !boleh(pengguna, 'pengajuan:hapus-milik')) {
    return problemResponse(request, 403, 'Forbidden', 'You cannot delete death reports.');
  }

  const { registrationNumber } = await params;
  const id = registrationNumberSchema.safeParse(registrationNumber);
  if (!id.success) {
    return problemResponse(
      request,
      400,
      'Bad Request',
      'The registration number is invalid.',
      validationErrors(id.error, 'path')
    );
  }

  try {
    const cakupan = await cakupanDataPengajuan(pengguna);
    if (!cakupan) {
      return problemResponse(request, 403, 'Forbidden', 'No officer territory is assigned to this account.');
    }
    const deleted = await prisma.deathReport.deleteMany({
      where: { registrationNumber: id.data, ...cakupan },
    });
    if (deleted.count === 0) {
      return problemResponse(request, 404, 'Not Found', 'The report was not found.');
    }
    revalidateTag('DeathReport', 'max');
    return new Response(null, { status: 204 });
  } catch (error) {
    if (isPrismaError(error, 'P2025')) {
      return problemResponse(
        request,
        404,
        'Not Found',
        'The report was not found.'
      );
    }
    if (isPrismaError(error, 'P2003')) {
      return problemResponse(
        request,
        409,
        'Conflict',
        'The report cannot be deleted while related records reference it.'
      );
    }
    console.error('Failed to delete death report from Next.js API:', error);
    return problemResponse(
      request,
      500,
      'Internal Server Error',
      'The report could not be deleted.'
    );
  }
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: { Allow: 'GET, HEAD, PATCH, DELETE, OPTIONS' },
  });
}
