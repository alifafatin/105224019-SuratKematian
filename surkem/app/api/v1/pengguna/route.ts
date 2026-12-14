import { ambilSesi } from "@/lib/dal";
import { boleh, normalisasiPeran } from "@/lib/otorisasi";
import prisma from "../../../../backend/src/config/prisma";
import { createProblemDetails } from "../../../../backend/src/http/problem-details";

function problem(request: Request, status: number, title: string, detail: string) {
  const url = new URL(request.url);
  return Response.json(
    createProblemDetails({
      status,
      title,
      detail,
      instance: `${url.pathname}${url.search}`,
      errors: [],
    }),
    {
      status,
      headers: { "Content-Type": "application/problem+json" },
    }
  );
}

export async function GET(request: Request) {
  const pengguna = await ambilSesi();
  if (!pengguna) {
    return problem(request, 401, "Unauthorized", "Authentication is required.");
  }
  if (!boleh(pengguna, "pengguna:lihat")) {
    return problem(request, 403, "Forbidden", "Only Dukcapil administrators can list users.");
  }

  try {
    const records = await prisma.authUser.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
      orderBy: { createdAt: "desc" },
    });
    const users = records.map((user) => ({
      ...user,
      role: normalisasiPeran(user.role),
    }));
    return Response.json({ users });
  } catch (error) {
    console.error("Failed to list Better Auth users:", error);
    return problem(request, 500, "Internal Server Error", "The user collection could not be loaded.");
  }
}
