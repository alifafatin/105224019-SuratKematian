import "server-only";

import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import prisma from "../backend/src/config/prisma.js";

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 5,
    customRules: {
      "/sign-in/email": {
        window: 60,
        max: 5,
      },
    },
  },
  user: {
    modelName: "AuthUser",
    additionalFields: {
      role: {
        type: ["PENGGUNA", "RTRW", "ADMIN"],
        defaultValue: "PENGGUNA",
        required: false,
        input: false,
      },
    },
  },
  plugins: [nextCookies()],
});
