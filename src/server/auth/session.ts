import "server-only";

import { headers } from "next/headers";
import { cache } from "react";

import { auth } from "./auth";

export type SessionUser = { id: string; name: string; email: string };

// Validates the session against the database (not just the cookie). Cached once per request.
// With Cache Components, callers must sit behind a <Suspense> boundary (it reads headers()).
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const { id, name, email } = session.user;
  return { id, name, email };
});
