import Link from "next/link";
import { sesiWajib } from "@/lib/dal";
import { boleh } from "@/lib/otorisasi";
import { daftarPengajuanUntuk } from "@/lib/layanan/death-report";

export const instant = false;

const labelRole = {
  PENGGUNA: "Warga",
  RTRW: "Petugas RT/RW",
  ADMIN: "Petugas Dukcapil",
} as const;

export default async function DasborPage() {
  const pengguna = await sesiWajib();
  const roleLabel = pengguna.peran === "ADMIN"
    ? labelRole.ADMIN
    : pengguna.peran === "RTRW"
      ? labelRole.RTRW
      : labelRole.PENGGUNA;
  const pengajuan = boleh(pengguna, "pengajuan:lihat")
    ? await daftarPengajuanUntuk(pengguna)
    : [];

  return (
    <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-sm font-semibold text-blue-800">{roleLabel}</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-950">
          Selamat datang, {pengguna.nama}
        </h1>
        <p className="mt-3 text-sm text-slate-600">
          Daftar pengajuan yang dapat diakses akun Anda.
        </p>
        {pengajuan === null ? (
          <p role="status" className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            Akun RT/RW belum memiliki wilayah tugas yang ditetapkan.
          </p>
        ) : pengajuan.length === 0 ? (
          <p className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
            Belum ada pengajuan yang dapat ditampilkan.
          </p>
        ) : (
          <ul className="mt-6 divide-y divide-slate-200">
            {pengajuan.map((item) => (
              <li key={item.registrationNumber} className="flex items-center justify-between gap-4 py-4">
                <div>
                  <p className="font-mono text-sm font-semibold text-slate-900">
                    {item.registrationNumber}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">{item.status}</p>
                </div>
                <Link
                  href={`/dashboard/${encodeURIComponent(item.registrationNumber)}`}
                  className="text-sm font-semibold text-blue-700 hover:underline"
                >
                  Lihat rincian
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
