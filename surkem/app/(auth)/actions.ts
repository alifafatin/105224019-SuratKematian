"use server";

import { isAPIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/lib/auth";

export type AuthActionState = {
  error?: string;
};

const SkemaDaftar = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi.").max(120, "Nama terlalu panjang."),
  email: z.string().trim().email("Masukkan email yang valid."),
  password: z.string().min(8, "Kata sandi minimal 8 karakter.").max(128, "Kata sandi terlalu panjang."),
});

const SkemaMasuk = SkemaDaftar.pick({
  email: true,
  password: true,
});

const pesanMasukGagal = "Email atau kata sandi salah.";

export async function daftar(
  _previousState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const input = SkemaDaftar.safeParse(Object.fromEntries(formData.entries()));
  if (!input.success) {
    return { error: input.error.issues[0]?.message ?? "Data pendaftaran tidak valid." };
  }

  try {
    await auth.api.signUpEmail({
      body: input.data,
      headers: await headers(),
    });
  } catch (error) {
    if (isAPIError(error)) {
      return { error: error.message };
    }
    throw error;
  }

  redirect("/dasbor");
}

export async function masuk(
  _previousState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const input = SkemaMasuk.safeParse(Object.fromEntries(formData.entries()));
  if (!input.success) {
    return { error: pesanMasukGagal };
  }

  try {
    await auth.api.signInEmail({
      body: input.data,
      headers: await headers(),
    });
  } catch (error) {
    if (isAPIError(error)) {
      return { error: pesanMasukGagal };
    }
    throw error;
  }

  redirect("/dasbor");
}

export async function keluar(_formData: FormData): Promise<void> {
  await auth.api.signOut({
    headers: await headers(),
  });

  redirect("/masuk");
}
