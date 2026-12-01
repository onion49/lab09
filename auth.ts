import "dotenv/config";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "@better-auth/prisma-adapter";

export const auth = betterAuth({
  database: prismaAdapter({} as never, {
    provider: "postgresql",
  }),
  socialProviders: {
    github: {
      clientId: process.env.GITHUB_CLIENT_ID ?? "placeholder",
      clientSecret: process.env.GITHUB_CLIENT_SECRET ?? "placeholder",
      scope: ["read:user", "user:email"],
    },
  },
});