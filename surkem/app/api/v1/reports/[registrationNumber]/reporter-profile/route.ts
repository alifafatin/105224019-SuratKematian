import { z } from 'zod';
import prisma from '../../../../../../backend/src/config/prisma';
import {
  createProblemDetails,
  validationErrors,
} from '../../../../../../backend/src/http/problem-details';
import { ambilSesi } from '@/lib/dal';
import { boleh } from '@/lib/otorisasi';
import { cakupanDataPengajuan } from '@/lib/layanan/death-report';

const registrationNumberSchema = z.string().trim().min(1).max(100);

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
    const report = await prisma.deathReport.findFirst({
      where: { registrationNumber: id.data, ...cakupan },
      select: {
        reporterProfile: {
          select: { nama: true, phone: true },
        },
      },
    });
    if (!report) {
      return problemResponse(
        request,
        404,
        'Not Found',
        'The report was not found.'
      );
    }
    if (!report.reporterProfile) {
      return problemResponse(
        request,
        404,
        'Not Found',
        'The report has no linked reporter profile.'
      );
    }
    return Response.json({ profile: report.reporterProfile });
  } catch (error) {
    console.error('Failed to load death report reporter profile from Next.js API:', error);
    return problemResponse(
      request,
      500,
      'Internal Server Error',
      'The reporter profile could not be loaded.'
    );
  }
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: { Allow: 'GET, HEAD, OPTIONS' },
  });
}
