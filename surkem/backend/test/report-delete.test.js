const assert = require('node:assert/strict');
const test = require('node:test');
const { deleteReportByRegistrationNumber } = require('../src/services/delete-report');

test('menghapus satu pengajuan berdasarkan nomor registrasi', async () => {
  let where;
  const prisma = {
    deathReport: {
      async deleteMany(args) {
        where = args.where;
        return { count: 1 };
      },
    },
  };

  assert.equal(await deleteReportByRegistrationNumber(prisma, 'SRK-UJI-0001'), true);
  assert.deepEqual(where, { registrationNumber: 'SRK-UJI-0001' });
});

test('melaporkan pengajuan yang sudah tidak ada tanpa galat Prisma', async () => {
  const prisma = {
    deathReport: {
      async deleteMany() {
        return { count: 0 };
      },
    },
  };

  assert.equal(await deleteReportByRegistrationNumber(prisma, 'SRK-TIDAK-ADA'), false);
});

test('dua permintaan hapus serentak menghasilkan satu sukses dan satu tidak ditemukan', async () => {
  const reports = new Set(['SRK-UJI-0002']);
  const prisma = {
    deathReport: {
      async deleteMany({ where }) {
        return { count: Number(reports.delete(where.registrationNumber)) };
      },
    },
  };

  const results = await Promise.all([
    deleteReportByRegistrationNumber(prisma, 'SRK-UJI-0002'),
    deleteReportByRegistrationNumber(prisma, 'SRK-UJI-0002'),
  ]);

  assert.deepEqual(results.sort(), [false, true]);
});
