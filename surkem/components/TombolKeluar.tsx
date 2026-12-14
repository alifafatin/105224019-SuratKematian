"use client";

import { keluar } from "@/app/(auth)/actions";

export default function TombolKeluar() {
  return (
    <form action={keluar}>
      <button
        type="submit"
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-red-50 hover:text-red-700"
      >
        Keluar
      </button>
    </form>
  );
}
