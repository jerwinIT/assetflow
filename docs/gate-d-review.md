# Gate D review (Task 5.1): secrets and deployment

Gate D: a public demo environment is available, setup instructions work, and secrets are not exposed. This document covers the **secrets and production-configuration** part (Task 5.1). The demo data (5.2, recorded in CLAUDE.md), the assistant in production (5.3, section 9), the README (5.4, section 10) and the production smoke test (5.5, section 11) have their own sections.

Reviewed 2026-12-08 on `main` at `eea7cf4`. Status: **passed (2026-12-08).** F1 accepted, F2 fixed and deployed with PR #24, F3 and the owner checks confirmed by the owner.

**Gate D: passed (2026-12-09).** Sections 1–8 (Task 5.1), 9 (assistant in production), 10 (README followed in a fresh clone) and 11 (production smoke test) all pass. No open gaps: F1 accepted, F2, F3 and F5 fixed, F4 worked around and parked with a recorded reason.

## Summary

| # | Check | Result | Evidence |
| --- | --- | --- | --- |
| 1 | Secrets in git history | **Pass** | All commits scanned (see below); only synthetic test values |
| 2 | Secrets in the client bundle | **Pass** | `next build`, then the env names, secret patterns and every `.env` value searched in 107 public files |
| 3 | RLS on every table | **Pass** (after F2) | All 11 app tables; `_prisma_migrations` fixed by migration `prisma_migrations_rls`; `tests/setup/rls.db.test.ts` |
| 4 | Dependencies | **Pass, one advisory accepted (F1)** | `npm audit`: 3 "high" = one advisory in Prisma CLI tooling (F1); `cn` verified |
| 5 | Server logs | **Pass** | Only error names, codes and ids are logged |
| 6 | Production endpoints | **Pass** | `/api/health` 200 `{"status":"ok"}` with `no-store` and HSTS; `/api/auth/*` 404 |
| 7 | Production configuration | **Pass** | Confirmed by the owner, 2026-12-08 (section 7) |
| 8 | Parked Gate D items | **Decided** | `docs/parking-lot.md` (Milestone 5 plan, 2026-12-08) |
| 9 | Assistant in production | **Pass** | Section 9: owner-only key with a spend limit, Production-only variables, one real request confirmed |
| 10 | README and stranger setup | **Pass** (after F4/F5) | Section 10: fresh clone, `npm test` 327, `npm run test:e2e` 30 |
| 11 | Production smoke test | **Pass** | Section 11: sign-up → import → edit/archive/restore → dashboard → assistant → sign-out; cap message in tests |

## 1. Git history

- **Committed file names**: the only env-like file ever committed is `.env.example`. No `.env`, `.pem` or key files appear in any commit.
- **Patterns searched in every added line of every commit**:
  - connection URLs (`postgres://`, `postgresql://`, Supabase pooler hosts)
  - Anthropic keys (`sk-ant-`), Supabase tokens (`sbp_`), JWTs (`eyJ…`)
  - GitHub and AWS tokens, private-key headers
  - `SECRET` / `PASSWORD` / `API_KEY` / `TOKEN` assignments
- **Every hit was synthetic test data or a false positive**:
  - `prisma/seed-data.ts` `SEED_PASSWORD`: the synthetic dev/test password, committed on purpose (CLAUDE.md → Seed data). The seed refuses to run on Vercel or with `NODE_ENV=production`, so it never exists in production.
  - `tests/e2e/*.ts` `PASSWORD`: the synthetic password for throwaway e2e users.
  - `src/server/errors.test.ts`: the fake URL `postgres://user:secret@host`, used to prove error messages are never shown.
  - `package-lock.json`: an npm `sha512` integrity hash that contains `eyJ`.
- No Supabase project host or project ref appears in any commit. The production URL in `CLAUDE.md` is public on purpose.

## 2. Client bundle

- **Build**: `npm run build` (Next.js 16.5, the same build as Vercel without the migrate step).
- **Files scanned**: `.next/static` (38 files) plus the prerendered HTML and RSC payloads in `.next/server/app`, 107 public files in total.
- **Server env var names**: none found (`DATABASE_URL`, `DIRECT_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `ANTHROPIC_API_KEY`, `ASSISTANT_*`).
- **Secret patterns**: none found (`postgres://`, `sk-ant-`, Supabase hosts).
- **Real values**: a script (kept outside the repo; it prints variable names only, never values) compared every `.env` value of 8+ characters with the public files. No match for `DATABASE_URL`, `DIRECT_URL`, `BETTER_AUTH_SECRET` or `ANTHROPIC_API_KEY`.
- **Public variables**: the app has no `NEXT_PUBLIC_*` variables at all.

## 3. Row-level security

- **App tables**: each of the 11 tables created by the migrations has `ENABLE ROW LEVEL SECURITY` and no policies or grants:
  - Organization, user, session, account, verification, Membership, Asset
  - AssetActivity, ImportJob, SignInAttempt, AssistantProposal
- **F2**: Prisma's own `_prisma_migrations` table also lives in `public`. It holds migration names, checksums and timestamps, with no user data.
  - **Test**: it already had RLS, because that Supabase project has the `ensure_rls` event trigger, which switches RLS on for every new table.
  - **Dev**: no such trigger, and RLS was off on that table. Production is unknown.
- **Fixed**: migration `20261208120000_prisma_migrations_rls` (`ALTER TABLE "_prisma_migrations" ENABLE ROW LEVEL SECURITY`).
  - Applied to dev and test on 2026-12-08. Production gets it from the Vercel build on merge.
  - Prisma connects as the table owner (`postgres`), which bypasses RLS, so `migrate deploy` and `migrate status` keep working (checked on dev and test).
- **New guard**: `tests/setup/rls.db.test.ts` (db project) fails if any table in `public` has RLS off or any policy exists. It runs against the test database, where the `ensure_rls` trigger already turned RLS on for this table, so it couldn't be seen failing for F2. It guards future migrations.

## 4. Dependencies

- **`npm audit`** reports 3 "high" findings, all from one advisory, [GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw): ReDoS in `effect` ≤ 3.22.0 `Schema.TemplateLiteral`.
- **The chain**: `prisma@7.10.1` (CLI) → `@prisma/config@7.10.1`, which pins `effect@3.20.0` exactly.
- **Why there's no real exposure (F1)**:
  - Only the Prisma CLI loads it, to read our own `prisma.config.ts` at generate, migrate and build time.
  - `@prisma/config` never uses `TemplateLiteral`.
  - The app's runtime (`@prisma/client` + `@prisma/adapter-pg`) doesn't use `effect`.
  - No user input reaches it.
- **Why the suggested fix doesn't work**: `npm audit fix --force` would downgrade to Prisma 6, a breaking change. 7.10.1 is the newest Prisma 7 (npm's `latest` tag is an 8.0 RC).
- **`cn` 0.5.2** (the shadcn helper's import) is verified:
  - published by the shadcn maintainer from `github.com/shadcn-ui/cn`, MIT
  - described as a drop-in for `clsx` + `tailwind-merge`
  - no dependencies, no install scripts (npm `allowScripts` only covers Prisma anyway)
  - no `fetch`, `child_process`, `process.env` or network modules in `dist`
  - its `bin/cn.mjs` CLI is never run by the app

## 5. Server logs

- **Our logging helpers**: every server log line goes through `logServerError` or `logServerEvent` (`src/server/errors.ts`). They write the error's name and code plus ids passed by the caller (e.g. `proposal=<id> code=<code>`). Error messages are never logged, because Prisma and auth messages can contain query values or emails.
- **Health check**: `health.service.ts` logs the error name only.
- **Better Auth's own logger**:
  - Sign-in warnings ("User not found", "Invalid password") carry no email.
  - "Failed to create user" with the error object is logged only in development.
- **Server Action arguments**: `next.config.ts` sets `logging.serverFunctions: false`, so `next dev` doesn't log them; production never did.

## 6. Production endpoints (checked 2026-12-08)

- `GET /api/health` → `200 {"status":"ok"}`, with `Cache-Control: no-store` and HSTS (from Vercel). There's no `X-Powered-By` header.
- `POST /api/auth/sign-up/email` → `404`. Better Auth's HTTP endpoints are closed (Task 3.5), so sign-up only goes through our validated Server Action.

## 7. Owner checks (dashboard settings)

I can't see these settings, so the owner checked each one and confirmed all of them on 2026-12-08.

- [x] **Supabase `assetflow-prod`**: "Enable Data API" is off (Project Settings → Data API). Same for `assetflow-dev` and `assetflow-test`.
- [x] **Supabase `assetflow-prod`**: the database password is letters and digits only, and isn't reused from dev or test.
- [x] **Vercel → Settings → Environment Variables**:
  - `DATABASE_URL`, `DIRECT_URL`, `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` are set for **Production only**, not Preview or Development. *Correction (2026-12-09, Task 5.3): the owner's screenshot showed all four as Production and Preview. Low risk (`vercel.json` deploys only `main`), but a Preview deployment would have used the production database and secret. Fixed the same day: Production only, redeployed (section 9).*
  - `BETTER_AUTH_SECRET` is its own value, different from dev.
  - No `ANTHROPIC_API_KEY` or `ASSISTANT_*` variables exist yet (they come in Task 5.3).
- [x] **GitHub → repo → Settings → Secrets**: only `TEST_DATABASE_URL` and `TEST_DIRECT_URL` (the test project). No production or dev values.
- [x] **Anthropic**: the dev key used in the Task 4.5 run (partly visible in a screenshot) is deleted in the Claude Console and removed from `.env`, with `ASSISTANT_MODEL_PROVIDER=stub` again. Revoked by the owner. `ASSISTANT_MODEL_PROVIDER=stub` checked in `.env` on 2026-12-08; the revoked value on its `ANTHROPIC_API_KEY` line was then cleared. Task 5.3 needs a new key for production, with a spend limit.

## 8. Parked Gate D items

Decided in the Milestone 5 plan (2026-12-08), recorded in `docs/parking-lot.md`:

- Demo sign-up protection: swapped into scope as Task 5.2.
- Sign-in throttle by IP, fuller server error logs and scheduled reminders: kept parked.

## 9. Assistant in production (Task 5.3, 2026-12-09)

Owner steps (I can't see these settings):

- [x] **Claude Console**: a workspace and API key used only by AssetFlow, with a monthly spend limit set before the key was used. The key was never pasted into chat or the repo.
- [x] **Vercel → Production env vars**: `ANTHROPIC_API_KEY` (Sensitive) and `ASSISTANT_ENABLED=true`, Production only, then a redeploy.
- [x] **Variable names checked** (owner's screenshots of the list, 2026-12-09): no `ASSISTANT_MODEL_PROVIDER`, `ASSISTANT_STUB_ALLOWED`, `ASSISTANT_DAILY_USER_CAP` or `ASSISTANT_DAILY_GLOBAL_CAP`. The first screenshot showed `ASSISTANT_ENABLED` and the four Task 5.1 variables (`DATABASE_URL`, `DIRECT_URL`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`) scoped to **Production and Preview** (see section 7). The owner changed all six to **Production only** (`DATABASE_URL` and `BETTER_AUTH_SECRET` recreated as Sensitive, which also cleared Vercel's "Needs Attention" badge on `DATABASE_URL`) and redeployed. After the redeploy: `/api/health` 200 ok, no errors in Vercel's logs, the existing session still valid (sign-in secret unchanged) and the Assistant link and form shown.

Code checks:

- **Stub can't run on Vercel**: `stubModelClient()` throws whenever `VERCEL` is set, before `ASSISTANT_STUB_ALLOWED` is considered. `stub.test.ts` covers `VERCEL` + `NODE_ENV=production` + `ASSISTANT_STUB_ALLOWED=true` (and `getModelClient()` with provider `stub`), and an unset provider with no key giving `MODEL_NOT_CONFIGURED`.
- **Caps are the defaults**: `dailyCaps()` returns 20 per user / 200 global unless `ASSISTANT_DAILY_*` is set (`assistant.service.db.test.ts`); production sets neither.

Production check (synthetic workspace "Northwind Digital"):

- `/api/health` → `{"status":"ok"}`; the nav shows Assistant (flag on).
- Request "Mark extra-demo.example as needs attention" → proposed: Edit "Extra column", Status Active → Needs attention, expiry 15 minutes.
- Confirmed → "Asset updated". The asset shows Needs attention and its history has "Admin edited this asset via the assistant" (Status Active → Needs attention). No console errors.

## 10. README and stranger-setup test (Task 5.4, 2026-12-09)

`README.md` written, then followed word for word in a fresh clone in a scratch folder, on a second machine (Windows 11, Node 24.22.3, npm 11.21.1, installed for this test; the machine had Node 22.14, which can't run the project's `.mts`/`.ts` scripts). The one step not done as written: creating Supabase projects. The owner copied the existing `.env` and `.env.test.local` into the clone (the dev and test projects already exist).

| README step | Result |
| --- | --- |
| `npm install` (incl. `prisma generate`) | Pass. Reports the 3 "high" findings of F1; the README now says so and warns against `npm audit fix --force` |
| `npm run db:migrate` (dev) | **Fail**, F4: replaced in the README by `npx prisma migrate deploy`, which passes |
| `npm run db:migrate:test` | **Fail** (printed the `dotenv` package's own CLI help), F5: fixed, passes |
| `npm run db:seed` | Pass: 2 organizations, 5 users, 20 assets |
| `npm run db:seed:test` | Same failure as `db:migrate:test` before F5; passes after |
| `npm run dev`, sign in as `maya@brightline.example` | Pass: dashboard for Brightline Media (12 active assets); no console or server errors |
| `npm test` | Pass: 36 files, 327 tests |
| `npx playwright install chromium`, `npm run test:e2e` | Pass: 30 tests |

The README holds no secret values: variable names only, and the seed password is referenced by its location in `prisma/seed-data.ts`.

## 11. Production smoke test (Task 5.5, 2026-12-09)

Run on https://assetflow-alpha-inky.vercel.app in the desktop app's browser pane, as a new user. The owner typed the sign-up name, email and password (fictional values) and picked the CSV in the file dialog; I drove and checked every other step. The console showed no errors at any step.

| Step | Result |
| --- | --- |
| `GET /api/health` | `200 {"status":"ok"}`; checked again at the end (`POST /api/auth/sign-up/email` still 404) |
| Sign-up (demo notice shown) → onboarding | Workspace "Automata" created; the user is its Admin; dashboard shows "No assets yet" |
| Sample CSV | `/samples/assetflow-sample.csv` served as `text/csv`, identical to `public/samples/assetflow-sample.csv` |
| Import preview | 12 rows checked: 9 ready, 3 with problems (row 11 no name, row 12 "Category must be one of…", row 13 "Same domain as row 2"); "Nothing has been saved yet" |
| Import confirm | "Imported 9 assets", 3 skipped; history says "created this asset by CSV import" |
| Search `lumen` | `?q=lumen`: the 2 Lumen Bakery assets ("Showing 1–2 of 2") |
| Edit "Lumen Bakery online shop" | Status Pending → Active, notes replaced; "Changes saved."; history shows both fields old → new |
| Archive | Confirmation dialog, "Asset archived"; listed under Archived (1 of 1); dashboard 8 total, Website 3 |
| Restore | "Asset restored"; history: created → edited → archived → restored |
| Dashboard after restore | 9 total; Active 5, Pending 1, Needs attention 1, Inactive 2; Domain 2, Website 4, Hosting 1, Social account 1, Other 1 (= the 9 valid rows plus the edit) |
| Assistant | "Mark fernhillcafe.example as needs attention" → proposed Edit "Fernhill Cafe domain", Status Active → Needs attention, 15-minute expiry → Confirm → "Asset updated"; history "edited this asset via the assistant"; dashboard Active 4, Needs attention 2 |
| Sign out | Back on `/sign-in`; opening `/dashboard` redirects to `/sign-in` |

**Sign-up cap message** (not tried on production, so the day's sign-ups weren't used up):

- Tests: `auth.service.test.ts` (refused with `SIGN_UP_CAP_MESSAGE`, Better Auth never called), `sign-up-cap.test.ts` and `sign-up-cap.db.test.ts`: 3 files, 8 tests passed.
- UI: the dev server with `SIGN_UP_DAILY_CAP=0` (`.claude/launch.json` → `dev-signup-closed`, port 3003, dev database). Submitting the sign-up form showed "Sign-ups for this demo are closed for today. Please try again after midnight UTC."; the server log shows only `POST /sign-up 200`; no console errors.

Notes:

- The first upload attempt in the browser pane attached no file (the browser blocked the submit with "Please select a file"; no request reached `/api/imports`); the second attempt worked. A tooling issue, not an app one.
- The smoke workspace and its user stay in production (synthetic data; the app has no account or workspace deletion). It used 1 of today's 50 sign-ups and 1 of the account's 20 assistant requests.

## Findings and proposed fixes

| # | Finding | Risk | Proposal |
| --- | --- | --- | --- |
| F1 | `effect` ReDoS advisory in Prisma CLI tooling | Low: build-time tooling, our own config only, vulnerable function unused | **Accepted** 2026-12-08. Recheck `npm audit` on the next Prisma 7.x patch. No `overrides` (an untested version under Prisma's exact pin) |
| F2 | `_prisma_migrations` has no RLS (dev; production unknown) | Low: no user data, and only matters if the Data API is ever turned back on | **Fixed** 2026-12-08: migration `prisma_migrations_rls` (dev and test applied, production on merge) and `tests/setup/rls.db.test.ts` |
| F3 | Dev Anthropic key still in `.env` after being partly shown | Medium until revoked | **Done** 2026-12-08: the owner revoked it in the Claude Console |
| F4 | `npm run db:migrate` (`prisma migrate dev`) fails: it replays migrations into an empty shadow database, where F2's `ALTER TABLE "_prisma_migrations"` finds no table (P3018). `migrate deploy` (CI, Vercel, `db:migrate:test`) creates that table first and is unaffected; the dev database was not touched | Low: setup works with `migrate deploy`; only creating a *new* migration is blocked | **Worked around** 2026-12-09: the README sets up with `npx prisma migrate deploy`. The real fix (make the statement conditional) changes an applied migration's checksum in all three databases, so it is **parked** until a new migration is needed (`docs/parking-lot.md`) |
| F5 | `db:migrate:test` / `db:seed:test` ran the wrong `dotenv` command: both `dotenv` 18 (which now ships its own CLI) and `dotenv-cli` install a `dotenv` binary, and which one wins depends on install order | Medium: test setup failed on a fresh install | **Fixed** 2026-12-09: the scripts and `.claude/launch.json` call `dotenv-cli`, a name only `dotenv-cli` provides |
