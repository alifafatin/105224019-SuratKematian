import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
import { catatKejadian } from "@/lib/log";

const handlers = toNextJsHandler(auth);

export const GET = handlers.GET;

export async function POST(request: Request) {
  const url = new URL(request.url);
  let email: string | undefined;
  if (url.pathname.endsWith("/sign-in/email")) {
    try {
      const cloned = await request.clone().json();
      if (cloned && typeof cloned.email === "string") {
        email = cloned.email;
      }
    } catch {
      // Abaikan body non-JSON; Better Auth akan menangani validasi.
    }
  }

  const response = await handlers.POST(request);

  if (
    url.pathname.endsWith("/sign-in/email") &&
    (response.status === 401 || response.status === 429)
  ) {
    catatKejadian("login_gagal", {
      rute: url.pathname,
      status: response.status,
      email,
    });
  }

  return response;
}
