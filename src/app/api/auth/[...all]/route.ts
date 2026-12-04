import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/server/auth/auth";

// Better Auth's own HTTP endpoints (sign-in/up/out, get-session). The app's forms use Server
// Actions; this handler exists because Better Auth requires it.
export const { GET, POST } = toNextJsHandler(auth);
