import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

// Fast pre-check only: redirects requests WITHOUT a session cookie away from protected pages
// before rendering. It does not validate the cookie (Better Auth's docs: not secure on its own).
// The authority is requireOrgContext() / requireUser() in every protected page, layout, and
// Server Action.
export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Pages that require a session. Keep in sync with src/app/(app)/ and onboarding.
  matcher: ["/dashboard/:path*", "/assets/:path*", "/import/:path*", "/onboarding/:path*"],
};
