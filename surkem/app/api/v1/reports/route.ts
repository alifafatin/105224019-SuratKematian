import { randomUUID } from 'node:crypto';
import { revalidateTag } from 'next/cache';
import { createDeathReportSchema } from '@/lib/schemas/death-report-api';
import { toDeathReport, type DeathReportRow } from '@/lib/api/death-report';
import prisma from '../../../../backend/src/config/prisma';
import { encryptSensitiveValue } from '../../../../backend/src/security/sensitive-data';
import {
  createProblemDetails,
  validationErrors,
} from '../../../../backend/src/http/problem-details';
import { ambilSesi } from '@/lib/dal';
import { boleh } from '@/lib/otorisasi';
import {
  cakupanDataPengajuan,
  cariPengajuanAman,
} from '@/lib/layanan/death-report';
import { z } from 'zod';

const reportStatuses = [
  'DRAFT_ENCRYPTED',
  'AWAITING_RTRW_APPROVAL',
  'ED25519_SIGNED',
  'PROCESSING_DUKCAPIL',
  'CERTIFICATE_ISSUED',
] as const;

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).optional(),
  batas: z.coerce.number().int().min(1).max(50).optional(),
  status: z.enum(reportStatuses).optional(),
  q: z.string().trim().max(50).optional(),
}).strict().refine(
  ({ limit, batas }) => limit === undefined || batas === undefined,
  { message: 'Gunakan salah satu parameter limit atau batas.', path: ['batas'] }
);

const reportBodySchema = createDeathReportSchema.superRefine((data, context) => {
  const isValidDate = (value: string) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  };

  if (data.dateOfBirth && !isValidDate(data.dateOfBirth)) {
    context.addIssue({
      code: 'custom',
      path: ['dateOfBirth'],
      message: 'Tanggal lahir tidak valid.',
    });
  }
  if (!isValidDate(data.dateOfDeath)) {
    context.addIssue({
      code: 'custom',
      path: ['dateOfDeath'],
      message: 'Tanggal kematian tidak valid.',
    });
  }
  if (
    data.authMethod === 'email' &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.reporterContact)
  ) {
    context.addIssue({
      code: 'custom',
      path: ['reporterContact'],
      message: 'Email tidak valid.',
    });
  }
  if (data.authMethod === 'whatsapp') {
    const digits = data.reporterContact.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 15) {
      context.addIssue({
        code: 'custom',
        path: ['reporterContact'],
        message: 'Nomor telepon tidak valid.',
      });
    }
  }
});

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

export async function GET(request: Request) {
  const pengguna = await ambilSesi();
  if (!pengguna) {
    return problemResponse(request, 401, 'Unauthorized', 'Authentication is required.');
  }
  if (!boleh(pengguna, 'pengajuan:lihat')) {
    return problemResponse(request, 403, 'Forbidden', 'You cannot view death reports.');
  }

  const url = new URL(request.url);
  const rawQuery: Record<string, string> = {};
  for (const [key, value] of url.searchParams) {
    rawQuery[key] = value;
  }
  const query = listQuerySchema.safeParse(rawQuery);
  if (!query.success) {
    return problemResponse(
      request,
      400,
      'Bad Request',
      'One or more query parameters are invalid.',
      validationErrors(query.error, 'query')
    );
  }

  const { page, status, q } = query.data;
  const limit = query.data.batas ?? query.data.limit ?? 25;
  if (q !== undefined) {
    const reports = await cariPengajuanAman(pengguna, q);
    if (!reports) {
      return problemResponse(request, 403, 'Forbidden', 'No officer territory is assigned to this account.');
    }
    return Response.json({ reports });
  }
  const cakupan = await cakupanDataPengajuan(pengguna);
  if (!cakupan) {
    return problemResponse(request, 403, 'Forbidden', 'No officer territory is assigned to this account.');
  }
  const where = { ...cakupan, ...(status ? { status } : {}) };

  try {
    const [rows, total] = await prisma.$transaction([
      prisma.deathReport.findMany({
        where,
        orderBy: { submittedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.deathReport.count({ where }),
    ]);

    return Response.json({
      reports: rows.map((row: DeathReportRow) => toDeathReport(row)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Failed to list death reports from Next.js API:', error);
    return problemResponse(
      request,
      500,
      'Internal Server Error',
      'The report collection could not be loaded.'
    );
  }
}

export async function POST(request: Request) {
  const pengguna = await ambilSesi();
  if (!pengguna) {
    return problemResponse(request, 401, 'Unauthorized', 'Authentication is required.');
  }
  if (!boleh(pengguna, 'pengajuan:buat')) {
    return problemResponse(request, 403, 'Forbidden', 'Only warga accounts can submit a report.');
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

  const input = reportBodySchema.safeParse(body);
  if (!input.success) {
    return problemResponse(
      request,
      422,
      'Unprocessable Content',
      'The request body contains invalid report data.',
      validationErrors(input.error, 'body')
    );
  }

  try {
    const id = randomUUID();
    const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const registrationNumber = `SRK-${dateStamp}-${id.slice(0, 6).toUpperCase()}`;
    const { consent: _consent, ...reportData } = input.data;
    const reporterProfile =
      input.data.authMethod === 'whatsapp'
        ? await prisma.wargaProfile.findUnique({
            where: { phone: input.data.reporterContact.replace(/\D/g, '') },
            select: { id: true },
          })
        : null;

    const row = await prisma.deathReport.create({
      data: {
        id,
        registrationNumber,
        ...reportData,
        pemilikId: pengguna.id,
        reporterNik: input.data.reporterNik
          ? encryptSensitiveValue(input.data.reporterNik, 'DeathReport.reporterNik')
          : null,
        deceasedNik: encryptSensitiveValue(input.data.deceasedNik, 'DeathReport.deceasedNik'),
        dateOfBirth: input.data.dateOfBirth || null,
        reporterProfileId: reporterProfile?.id,
      },
    });

    revalidateTag('DeathReport', 'max');
    const location = new URL(
      `/api/v1/reports/${encodeURIComponent(registrationNumber)}`,
      request.url
    ).toString();
    return Response.json(
      { report: toDeathReport(row) },
      { status: 201, headers: { Location: location } }
    );
  } catch (error) {
    if (isPrismaError(error, 'P2002')) {
      return problemResponse(
        request,
        409,
        'Conflict',
        'A report with the same unique value already exists.'
      );
    }
    console.error('Failed to create death report from Next.js API:', error);
    return problemResponse(
      request,
      500,
      'Internal Server Error',
      'The report could not be created.'
    );
  }
}
