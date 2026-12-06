// Better Auth's HTTP endpoints are CLOSED (Task 3.5). The app never calls them: sign-up, sign-in,
// sign-out and session reads go through Server Actions and server code that call `auth.api.*`
// directly (src/server/services/auth.service.ts, src/server/auth/session.ts), behind our zod
// schemas and sign-in throttle. Left open, /api/auth/* would let anyone skip both (e.g. POST
// /sign-up/email with an unbounded name, /update-user, or unthrottled /sign-in/email).
//
// Every method answers 404 here, so endpoints a future Better Auth version adds stay closed too.
// If a feature ever needs one (e.g. an OAuth callback), mount `toNextJsHandler(auth)` for that
// path only and record it in CLAUDE.md → Decisions.
function notFound() {
  return new Response("Not Found", { status: 404, headers: { "Cache-Control": "no-store" } });
}

export const GET = notFound;
export const POST = notFound;
export const PUT = notFound;
export const PATCH = notFound;
export const DELETE = notFound;
