import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/lib/auth";
import { normalisasiPeran, type Pengguna } from "@/lib/otorisasi";

export const ambilSesi = cache(async (): Promise<Pengguna | null> => {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) return null;

  return {
    id: session.user.id,
    email: session.user.email,
    nama: session.user.name,
    peran: normalisasiPeran(session.user.role),
  };
});

export async function sesiWajib(): Promise<Pengguna> {
  await connection();
  const pengguna = await ambilSesi();
  if (!pengguna) redirect("/masuk");
  return pengguna;
}
