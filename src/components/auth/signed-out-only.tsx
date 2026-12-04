import { redirect } from "next/navigation";

import { getSessionUser } from "@/server/auth/session";

// Server Component for sign-in / sign-up: a valid session (checked against the database, not
// just the cookie) goes straight to the workspace. Must sit behind <Suspense>.
export async function SignedOutOnly({ children }: { children: React.ReactNode }) {
  if (await getSessionUser()) redirect("/dashboard");
  return children;
}
