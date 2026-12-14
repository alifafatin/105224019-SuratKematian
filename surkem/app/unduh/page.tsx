import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { getDaftarSurat } from "@/lib/data";
import BadgeStatus from "@/components/BadgeStatus";

export const instant = false;

interface CatalogPageProps {
  searchParams?: Promise<{ q?: string }>;
}

async function UnduhCatalogContent({ searchParams }: CatalogPageProps) {
  await connection();
  const params = await searchParams;
  const searchQuery = (params?.q || "").trim().toUpperCase();
  const records = await getDaftarSurat();
  const filteredRecords = searchQuery
    ? records.filter((record) => record.noRegis.includes(searchQuery))
    : records;

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <header className="space-y-2 border-b border-slate-200 pb-6">
        <span className="rounded-full border border-blue-300 bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-950">
          Status Pengajuan
        </span>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Cek Status Pengajuan Surat Kematian
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-slate-600">
          Halaman publik hanya menampilkan nomor registrasi, tanggal pengajuan,
          dan status. Data pribadi hanya tersedia bagi pengguna yang berwenang.
        </p>
      </header>

      <section
        aria-labelledby="catalog-search-title"
        className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
      >
        <h2
          id="catalog-search-title"
          className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-700"
        >
          Cari berdasarkan nomor registrasi
        </h2>
        <form method="GET" action="/unduh" className="flex flex-col gap-3 sm:flex-row">
          <label htmlFor="catalog-search-input" className="sr-only">
            Nomor registrasi
          </label>
          <input
            id="catalog-search-input"
            name="q"
            type="search"
            defaultValue={params?.q || ""}
            placeholder="Contoh: SRK-20261213-ABC123"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-blue-700"
          />
          <button
            type="submit"
            className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-blue-700"
          >
            Cari Status
          </button>
          {searchQuery && (
            <Link
              href="/unduh"
              className="rounded-lg bg-slate-100 px-4 py-2.5 text-center text-sm font-medium text-slate-700 hover:bg-slate-200"
            >
              Reset
            </Link>
          )}
        </form>
      </section>

      <section aria-labelledby="catalog-records-title" className="space-y-4">
        <h2 id="catalog-records-title" className="text-base font-bold text-slate-900">
          Hasil ({filteredRecords.length})
        </h2>
        {filteredRecords.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <h3 className="text-base font-bold text-slate-900">
              {searchQuery ? "Nomor registrasi tidak ditemukan" : "Belum ada pengajuan"}
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              {searchQuery
                ? "Periksa kembali nomor registrasi yang dimasukkan."
                : "Pengajuan yang masuk akan ditampilkan di sini."}
            </p>
          </div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {filteredRecords.map((record) => (
              <li
                key={record.noRegis}
                className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="min-w-0 space-y-2">
                  <Link
                    href={`/unduh/${record.noRegis}`}
                    className="break-all font-mono text-sm font-bold text-blue-900 hover:underline"
                  >
                    {record.noRegis}
                  </Link>
                  <p className="text-xs text-slate-600">
                    Diajukan{" "}
                    {new Date(record.tanggalPengajuan).toLocaleDateString("id-ID")}
                  </p>
                </div>
                <BadgeStatus status={record.statusVerifikasi} size="sm" />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function UnduhCatalogPage({ searchParams }: CatalogPageProps) {
  return (
    <Suspense
      fallback={<p className="p-8 text-center text-slate-600">Memuat status pengajuan...</p>}
    >
      <UnduhCatalogContent searchParams={searchParams} />
    </Suspense>
  );
}
