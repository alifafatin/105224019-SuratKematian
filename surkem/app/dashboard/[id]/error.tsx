'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function DashboardReportError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error('Gagal memuat detail pengajuan dashboard:', error);
  }, [error]);

  const digest =
    error instanceof Error && 'digest' in error && typeof error.digest === 'string'
      ? error.digest
      : undefined;

  return (
    <main className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6 lg:px-8">
      <section
        aria-labelledby="dashboard-report-error-title"
        className="space-y-5 rounded-2xl border border-red-200 bg-white p-8 shadow-sm"
        role="alert"
      >
        <h1 id="dashboard-report-error-title" className="text-2xl font-bold text-slate-950">
          Detail pengajuan gagal dimuat
        </h1>
        <p className="text-sm text-slate-700">
          Layanan sedang mengalami kendala. Silakan coba lagi atau kembali ke dashboard.
        </p>
        {digest && (
          <p className="text-xs text-slate-600">
            Kode referensi: <code>{digest}</code>
          </p>
        )}
        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => retry()}
            className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Coba lagi
          </button>
          <Link
            href="/dashboard"
            className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Kembali ke dashboard
          </Link>
        </div>
      </section>
    </main>
  );
}
