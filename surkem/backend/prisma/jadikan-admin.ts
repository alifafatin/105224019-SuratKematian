import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL belum dikonfigurasi.");
}

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  throw new Error("Gunakan: npx tsx prisma/jadikan-admin.ts <email>");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

async function main() {
  const user = await prisma.authUser.update({
    where: { email },
    data: { role: "ADMIN" },
    select: { email: true, role: true },
  });

  console.log(`Role ${user.role} diberikan kepada ${user.email}.`);
}

main()
  .catch((error: unknown) => {
    console.error("Gagal menjadikan pengguna sebagai admin:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
