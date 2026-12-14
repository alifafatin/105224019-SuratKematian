import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import BadgeStatus from "@/components/BadgeStatus";
import { findSuratByNoRegis } from "@/lib/data";

export const instant = false;

interface PublicStatusPageProps {
  params: Promise<{ noRegis: string }>;
}

export default async function PublicStatusPage({ params }: PublicStatusPageProps) {
  await connection();
  const { noRegis } = await params;
  if (!/^SRK-\d{8}-[A-F0-9]{6}$/.test(noRegis)) notFound();

  const report = await findSuratByNoRegis(noRegis);
  if (!report) notFound();

  return (
    <main className="mx-auto max-w-3xl space-y-6">
      <nav aria-label="Breadcrumb" className="text-sm text-slate-600">
        <Link href="/" className="hover:text-blue-700">
          Beranda
        </Link>
        <span className="px-2">/</span>
        <Link href="/unduh" className="hover:text-blue-700">
          Cek Status
        </Link>
        <span className="px-2">/</span>
        <span className="font-mono text-slate-900">{report.noRegis}</span>
      </nav>

      <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="space-y-2 border-b border-slate-200 pb-5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Status Pengajuan
          </p>
          <h1 className="break-all font-mono text-xl font-extrabold text-slate-900 sm:text-2xl">
            {report.noRegis}
          </h1>
          <BadgeStatus status={report.statusVerifikasi} size="md" />
        </div>

        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-semibold text-slate-700">Tanggal pengajuan</dt>
            <dd className="mt-1 text-slate-600">
              {new Date(report.tanggalPengajuan).toLocaleDateString("id-ID")}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-700">Status penerbitan</dt>
            <dd className="mt-1 text-slate-600">
              {report.statusVerifikasi === "CERTIFICATE_ISSUED"
                ? "Akta telah diterbitkan oleh Dukcapil."
                : "Akta belum diterbitkan."}
            </dd>
          </div>
        </dl>

        <p className="rounded-lg bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">
          Untuk menjaga kerahasiaan, halaman publik tidak menampilkan identitas,
          NIK, kontak, maupun alamat yang tercantum dalam pengajuan.
        </p>

        <div className="flex flex-wrap gap-3 border-t border-slate-200 pt-5">
          <Link
            href="/unduh"
            className="rounded-lg bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-200"
          >
            Kembali ke cek status
          </Link>
          <Link
            href="/pengajuan"
            className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Ajukan laporan
          </Link>
        </div>
      </section>
    </main>
  );
}
