import "server-only";

import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";

import { authDatabase } from "@/server/db/auth-adapter";

// Better Auth handles identity and sessions only. Authorization and organization isolation live
// in our Membership model, src/server/context.ts, and the org-scoped repositories.
//
// Reads BETTER_AUTH_SECRET and BETTER_AUTH_URL from the environment (see .env.example).
export const auth = betterAuth({
  database: authDatabase,
  emailAndPassword: {
    enabled: true,
    // MVP: no email verification, no password reset (out of scope for Task 1.3).
    requireEmailVerification: false,
    autoSignIn: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  // Must stay the last plugin: lets Server Actions set the session cookie (Better Auth docs).
  plugins: [nextCookies()],
});
