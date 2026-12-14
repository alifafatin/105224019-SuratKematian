"use client";

import Link from "next/link";
import { useActionState } from "react";
import { masuk, type AuthActionState } from "../actions";

const initialState: AuthActionState = {};

export default function FormMasuk() {
  const [state, formAction, pending] = useActionState(masuk, initialState);

  return (
    <form action={formAction} className="w-full space-y-5 rounded-3xl border border-slate-200 bg-white p-8 shadow-lg sm:p-10">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">Masuk ke WebSurkem</h1>
        <p className="mt-2 text-sm text-slate-600">Gunakan akun pengguna WebSurkem Anda.</p>
      </div>

      <div>
        <label htmlFor="masuk-email" className="mb-1.5 block text-sm font-semibold text-slate-800">
          Email
        </label>
        <input
          id="masuk-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className="w-full rounded-lg border border-slate-300 px-3.5 py-3 text-sm text-slate-950 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
        />
      </div>

      <div>
        <label htmlFor="masuk-password" className="mb-1.5 block text-sm font-semibold text-slate-800">
          Kata sandi
        </label>
        <input
          id="masuk-password"
          name="password"
          type="password"
          autoComplete="current-password"
          minLength={8}
          maxLength={128}
          required
          className="w-full rounded-lg border border-slate-300 px-3.5 py-3 text-sm text-slate-950 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
        />
      </div>

      {state.error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-blue-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Memeriksa..." : "Masuk"}
      </button>

      <p className="text-center text-sm text-slate-600">
        Belum punya akun?{" "}
        <Link href="/daftar" className="font-semibold text-blue-700 hover:underline">
          Daftar
        </Link>
      </p>
    </form>
  );
}
