import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL belum dikonfigurasi.");
}

const inputSchema = z.object({
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  rt: z.string().trim().min(1).max(10),
  rw: z.string().trim().min(1).max(10),
  kelurahan: z.string().trim().min(1).max(120),
  kecamatan: z.string().trim().min(1).max(120),
  city: z.string().trim().min(1).max(120),
});

if (process.argv.length !== 8) {
  throw new Error(
    "Gunakan: npx tsx prisma/jadikan-petugas-rtrw.ts <email> <rt> <rw> <kelurahan> <kecamatan> <kota>"
  );
}

const input = inputSchema.parse({
  email: process.argv[2],
  rt: process.argv[3],
  rw: process.argv[4],
  kelurahan: process.argv[5],
  kecamatan: process.argv[6],
  city: process.argv[7],
});

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

async function main() {
  const user = await prisma.authUser.findUnique({
    where: { email: input.email },
    select: { id: true },
  });
  if (!user) {
    throw new Error(`Akun ${input.email} tidak ditemukan.`);
  }

  await prisma.$transaction([
    prisma.authUser.update({
      where: { id: user.id },
      data: { role: "RTRW" },
    }),
    prisma.petugasWilayah.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        rt: input.rt,
        rw: input.rw,
        kelurahan: input.kelurahan,
        kecamatan: input.kecamatan,
        city: input.city,
      },
      update: {
        rt: input.rt,
        rw: input.rw,
        kelurahan: input.kelurahan,
        kecamatan: input.kecamatan,
        city: input.city,
      },
    }),
  ]);

  console.log(`Akun ${input.email} ditetapkan sebagai petugas RT/RW.`);
}

main()
  .catch((error: unknown) => {
    console.error("Gagal menetapkan petugas RT/RW:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
