import { decryptSensitiveValue } from '../../backend/src/security/sensitive-data';
import { deathReportApiSchema, type DeathReportApi } from '@/lib/schemas/death-report-api';

export type DeathReportRow = {
  registrationNumber: string;
  reporterName: string;
  reporterNik: string | null;
  reporterContact: string;
  authMethod: string;
  relation: string;
  deceasedName: string;
  deceasedNik: string;
  gender: string;
  dateOfBirth: string | null;
  dateOfDeath: string;
  timeOfDeath: string;
  placeOfDeath: string;
  causeOfDeath: string;
  address: string;
  rt: string;
  rw: string;
  kelurahan: string;
  kecamatan: string;
  city: string;
  status: string;
  assignedRTRW: unknown;
  submittedAt: Date;
  documentNames: unknown;
  rtRwSignature: unknown;
  dukcapilIssuance: unknown;
  notes: string | null;
};

export function toDeathReport(row: DeathReportRow): DeathReportApi {
  const isEmail = row.authMethod === 'email';
  return deathReportApiSchema.parse({
    id: row.registrationNumber,
    reporter: {
      name: row.reporterName,
      nik: row.reporterNik
        ? decryptSensitiveValue(row.reporterNik, 'DeathReport.reporterNik')
        : '',
      email: isEmail ? row.reporterContact : '',
      phone: isEmail ? '' : row.reporterContact,
      relation: row.relation,
      authMethod: row.authMethod,
      isVerified: false,
    },
    deceased: {
      fullName: row.deceasedName,
      nik: decryptSensitiveValue(row.deceasedNik, 'DeathReport.deceasedNik'),
      gender: row.gender,
      dateOfBirth: row.dateOfBirth || '',
      dateOfDeath: row.dateOfDeath,
      timeOfDeath: row.timeOfDeath,
      causeOfDeath: row.causeOfDeath,
      placeOfDeath: row.placeOfDeath,
      address: row.address,
      rt: row.rt,
      rw: row.rw,
      kelurahan: row.kelurahan,
      kecamatan: row.kecamatan,
      city: row.city,
    },
    status: row.status,
    assignedRTRW: row.assignedRTRW,
    submittedAt: row.submittedAt.toISOString(),
    documents: row.documentNames,
    rtRwSignature: row.rtRwSignature || undefined,
    dukcapilIssuance: row.dukcapilIssuance || undefined,
    notes: row.notes || undefined,
  });
}
