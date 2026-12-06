# AssetFlow — Project Instructions for Claude Code

## What this project is
AssetFlow is an independently developed portfolio project based on a hypothetical business scenario: a digital marketing agency that needs one reliable place to track business assets (domains, websites, ownership, status, assignments).

**Problem:** Asset information is scattered across spreadsheets and messages. Staff need to see what assets exist, who is responsible, what state each is in, and which need attention.

Use synthetic data and fictional company names only. Never use employer or customer data.

Full reference: `docs/playbook.md`. Parking Lot: `docs/parking-lot.md`. Session notes: `docs/session-log.md`.

**Source of truth for Tasks 1.2 and 1.3:** `docs/architecture.md` (folder structure, code layers, organizationId scoping, onboarding) and `docs/data-model.md` (draft Prisma schema and data rules). The Decisions section below summarizes them; if they ever disagree, stop and ask.

## Working rules (mandatory)
- Work on ONE task at a time. Do not add features, change architecture, or add dependencies unless the current task requires it.
- Before changing anything, inspect the relevant existing code and follow its conventions.
- For any change touching more than one file, propose a short plan first and wait for my approval.
- If a requirement is unclear, state your assumption or ask. Do not invent requirements.
- If I suggest something outside the MVP, do not build it. Remind me to add it to `docs/parking-lot.md`.
- Keep changes small. After each change, list the files changed, why, how to test, and remaining risks.
- Never claim tests pass unless you actually ran them and saw the result.
- If unsure about a library's API or config, check the installed version or official docs. Do not guess method names.
- Never read, print, or commit secrets. Use `.env` (gitignored) and keep `.env.example` current.

## Stack (default; record any change in the Decisions section)
- Frontend: Next.js (App Router), React, TypeScript, Tailwind, shadcn/ui
- Backend: Next.js server code only (Route Handlers and/or Server Actions). NO separate Express or other backend service.
- Database: Supabase-hosted PostgreSQL, accessed ONLY through Prisma from server code (use Prisma migrations; transactions for multi-step writes). Supabase is used as a Postgres host only: do not use the Supabase client, Supabase Auth, Storage, or Realtime unless I approve it as a recorded decision.
- Tests: Vitest (business rules), Playwright (main user journeys)
- Delivery: GitHub Actions, one hosting provider. No Docker for local development (database is hosted on Supabase). A Dockerfile may be added later only if deployment needs it.
- No microservices, Kubernetes, event sourcing, or speculative abstractions.

## Next.js server-code rules
- Business logic and database access live in a server-only layer (e.g. `src/server/`), not inside React components or route files. Route Handlers and Server Actions stay thin: authenticate, validate, call the server layer, return the result.
- Mark server-only modules so they can never be imported into client code.
- Every Route Handler and Server Action must (1) check the session, (2) validate input on the server (e.g. zod), and (3) enforce role and organization scoping. Never rely on middleware or UI hiding alone for authorization.
- Prisma is only used from server code, always through the organization-scoped data access layer.
- Choose Server Actions vs Route Handlers per task and keep it consistent: record the convention in Decisions below. Use Route Handlers where an HTTP endpoint is needed (e.g. file upload, future webhooks).
- Secrets and `process.env` access only in server code. Only variables intentionally exposed to the browser may use the public prefix.
- Check the installed Next.js version's documentation before using an API. Do not assume behavior from older versions.
- If a long-running or scheduled job is needed later (reminders), propose the approach and ask me first. Do not add a background-job service speculatively.

## MVP scope (frozen for this phase)
1. Authentication and an organization/workspace boundary
2. Asset CRUD: create, view, edit, archive (name/domain, category, status, owner/assignee, notes)
3. Asset list with search, filter, sort, pagination
4. Asset detail page with activity history
5. Dashboard: total assets, assets by status/category
6. CSV import: preview, validation errors, explicit confirmation before saving
7. Audit/activity log for important changes
8. Basic role/permission checks; no access to another organization's records

**Later, only after the core MVP is stable:** AI assistant (proposes structured actions, user confirms), scheduled reminders, report export.

**Out of scope for first release:** SEO analytics platform, scraping websites, many third-party integrations, custom report builder, forecasting, mobile app, autonomous AI changes.

## Supabase / database rules
- Use separate databases for development and automated tests (and later production). Tests must NEVER run against the dev data, and must never touch production.
- Prisma needs two connection strings: a pooled one for the running app and a direct one for migrations. Check the current Supabase and Prisma docs for the exact settings. Do not guess. Variable names go in `.env.example`; real values only in `.env` / hosting secrets.
- Never print, log, or commit connection strings, passwords, or keys. Do not read `.env` aloud or paste its contents.
- Tables created in Supabase's `public` schema may be reachable through Supabase's auto-generated Data API. Since the app accesses data only via Prisma on the server, ask me to confirm and apply the right protection (disable the Data API or enable row-level security with no public policies) before any table holds data. Verify against current Supabase docs.
- Do not use the Supabase service-role key anywhere in this project.
- Migrations: use Prisma Migrate only. Never hand-edit the schema in the Supabase dashboard.
- Free-tier Supabase projects can pause when inactive. If the app cannot connect, check project status before assuming a code bug.

## Security and data rules
- Every query on organization data MUST be scoped by `organizationId`, enforced centrally (not remembered per endpoint).
- Validate every incoming request on the server (e.g. with zod). Never trust client input.
- Business rules live on the server.
- AI features (later): treat model output as untrusted. Validate against a schema, check permissions in application code, log actions, require user confirmation for edits or bulk changes.

## Definition of Done
A task is done only when:
- It works end-to-end in the intended user flow
- Inputs are validated server-side with understandable errors
- Authorization and organization isolation are enforced where relevant
- Loading, empty, success, and failure states are handled
- Relevant tests pass (and were actually run)
- No important console or server errors remain
- It is committed with a clear message and docs are updated

## Commands
<!-- Fill in once the scaffold exists -->
Requires Node 24+ and npm. Env setup: copy `.env.example` → `.env` (dev project) and create `.env.test.local` (test project); both gitignored.
- Install: `npm install` (postinstall runs `prisma generate`)
- Dev server: `npm run dev` → http://localhost:3000
- Database migrate (Prisma, against the dev database): `npm run db:migrate` (`prisma migrate dev`; add `-- --name <name>` for a new migration)
- Apply migrations to the test database: `npm run db:migrate:test` (refuses to run if `.env.test.local` is missing or points at dev)
- Generate Prisma client: `npm run db:generate`
- Unit tests: `npm test` (Vitest, single run: `unit` project + `db` project, which needs `.env.test.local` and runs `*.db.test.ts` against the test database) / `npm run test:watch`. One project only: `npx vitest run --project unit`
- E2E tests: `npm run test:e2e` (Playwright; builds and starts the app on :3100 against the test database). First time: `npx playwright install chromium`
- Lint/typecheck: `npm run lint` / `npm run typecheck`
- Production build: `npm run build` then `npm run start`

## Design
- Follow `docs/design.md` (dark only; tokens, typography, shadcn mapping, status pills, layout rules, per-screen checklist).
- Style with theme tokens (`src/app/globals.css`) and shadcn/ui components (`src/components/ui`) only. No hardcoded hex values or arbitrary Tailwind colors (`bg-[#...]`) in components.
- Ask before adding a new color; if approved, add it to `docs/design.md` and the global stylesheet.

## Decisions
<!-- Record each architecture decision here with a one-line reason -->
- [x] Backend approach: Next.js server code, no separate backend service (one app to build, deploy, and keep in sync)
- [x] Database: hosted Supabase PostgreSQL via Prisma only; no local Docker Postgres (faster setup)
- [x] Test database (Task 1.2): a separate Supabase project (`assetflow-test`). Locally its URLs live in `.env.test.local`; in CI they come from GitHub secrets `TEST_DATABASE_URL` / `TEST_DIRECT_URL`. Test tooling loads only that file via `tests/setup/test-env.ts` (not Next.js's env chain, which falls back to `.env` under `NODE_ENV=test`) and throws if it is missing or points at the dev database. Playwright uses port 3100 with `reuseExistingServer: false` so it never reuses a dev server. (Same Postgres/pooler behavior as dev; no Docker.)
- [x] Env files (Task 1.2): `.env` = dev only (`DATABASE_URL` transaction pooler for the app, `DIRECT_URL` session pooler for migrations). Next.js loads it automatically; the Prisma 7 CLI loads nothing itself, so `prisma.config.ts` imports `dotenv/config`. Already-set variables win, which is how `db:migrate:test` (`dotenv-cli`) and CI target the test database.
- [x] Prisma 7 setup (Task 1.2): pinned to 7.10.1 (npm's `latest` tag for `prisma` pointed at an 8.0 RC). Per the v7 docs, connection URLs are not in `schema.prisma` and `directUrl` no longer exists: the CLI uses `datasource.url = DIRECT_URL` in `prisma.config.ts`; the app passes `DATABASE_URL` to the required `@prisma/adapter-pg` driver adapter in `src/server/db/client.ts`. Generator `prisma-client`, output `src/server/db/generated/prisma` (gitignored, regenerated on install). Package is ESM (`"type": "module"`, as the Prisma 7 docs recommend). npm 11 install-script approvals (`allowScripts`) granted only to `prisma` and `@prisma/engines` (they fetch the migration engine).
- [x] First migration (Task 1.2): enums + `Organization` only. Task 1.3 added the Better Auth tables, Membership and Asset (migration `auth_membership_asset`); AssetActivity and ImportJob come in their tasks.
- [x] Supabase Data API protection (Task 1.2): "Enable Data API" must be turned off in both Supabase projects (dashboard setting, done by the owner) before any migration is applied, plus RLS enabled with no policies on every table as a backstop (Prisma connects as the table owner, which bypasses RLS). Each new table's migration must add `ENABLE ROW LEVEL SECURITY`.
- [x] Tooling (Task 1.2): Next.js 16.5 (`next.config.ts` sets `agentRules: false` and `experimental.agentUpgrade: false` so `next dev` doesn't generate an AGENTS.md: project instructions stay in this file; `next lint` no longer exists; `lint` runs `eslint`; `typecheck` runs `next typegen` first so Next's generated route types exist). Vitest in the Node environment, using Vite's native `resolve.tsconfigPaths` (no plugin). ESLint `no-restricted-imports` blocks the Prisma client outside `src/server/db/**`. CI (GitHub Actions): lint, typecheck, unit tests on push to main and on PRs.
- [x] Server Actions vs Route Handlers (Task 1.1): Server Actions for UI mutations (asset create/edit/archive, CSV import confirm). Route Handlers only where an HTTP endpoint is needed: the CSV upload/preview, plus the auth library's own handler. Server Components read via the service layer, never via Prisma directly. Every entry point does: `requireOrgContext()` → zod parse → permission check → service call. (Less boilerplate for forms; the upload gets an explicit size limit and is easy to test.)
- [x] Layering (Task 1.1): `src/app` (thin) → `src/server/services` (business rules, transactions, activity writes) → `src/server/db/repositories` (org-scoped Prisma). All `src/server/**` modules import `server-only`. (Keeps business logic out of components and routes.)
- [x] Organization scoping (Task 1.1): repositories are built from an `OrgContext` `{ userId, organizationId, role }` that only `requireOrgContext()` (session → membership) can produce; they add `organizationId` to every where/create. `organizationId` never comes from client input. Only `src/server/db/**` may import the Prisma client (enforced with ESLint `no-restricted-imports`). AssetActivity references Asset via a composite FK `(assetId, organizationId)`. Cross-org links the DB can't enforce (assignee, import job) are checked in services. Each repository has a cross-org test. (One central mechanism, not remembered per endpoint.)
- [x] Auth library (Task 1.1): Better Auth, email/password only; no social logins, no email verification for the MVP. Better Auth handles identity and sessions only; our own Organization/Membership models and `permissions.ts` own authorization and isolation. Do not use Better Auth's organization plugin unless a clear benefit is shown and recorded here. Verify every Better Auth API/config against its current official docs for the installed Next.js and Prisma versions. (Auth.js is now maintained by the Better Auth team, which recommends Better Auth for new projects; Credentials in Auth.js requires JWT sessions.)
- [x] Workspace onboarding (Task 1.1): sign-up creates the User only; a user with no membership is sent to `/onboarding`, which creates the Organization and an ADMIN Membership in one transaction. One active organization per user for the MVP; no invitations (multi-member orgs come from seed data).
- [x] Roles (Task 1.1, final in Task 2.4): exactly two, `ADMIN` and `MEMBER` (Prisma enum on Membership); no custom roles. Both can view assets, history and the dashboard, and create and edit assets. Only ADMIN can archive and import (CSV preview and confirm). The user who creates an organization becomes its ADMIN. `permissions.ts` `can(ctx, action)` is the single table (`asset:view`, `asset:create`, `asset:edit`, `asset:archive`, `asset:import`); every service checks it before acting, and denials return `FORBIDDEN` with a plain message. The UI hides actions the role can't perform (Archive button now; the Import link in Task 3.2) using the same `can()`, but the server is the authority. E2E creates members by inserting a Membership row into the test database (`tests/e2e/db.ts`, `pg`), since there are no invitations.
- [x] Assignee (Task 1.1): one nullable `assigneeId` = the responsible person, who must be a member of the same organization (checked in the service). Unassigned assets are allowed.
- [x] Categories and statuses (Task 1.1): fixed Prisma enums. Category: `DOMAIN`, `WEBSITE`, `HOSTING`, `SOCIAL_ACCOUNT`, `OTHER`. Status describes the asset's state, not a workflow step: `ACTIVE`, `PENDING` (not yet live), `NEEDS_ATTENTION`, `INACTIVE`. Archiving is separate (`archivedAt`), so the last status is kept; archived assets are hidden by default and excluded from dashboard counts.
- [x] Domain uniqueness (Task 1.1): unique per organization, including archived assets (`@@unique([organizationId, domain])`). Normalize before saving and comparing: lowercase, strip protocol, leading `www.`, and trailing slash. An empty domain is stored as null and is never a duplicate. If the conflict is with an archived asset, the error says so. CSV import (Task 3.3) uses the same rule: a row whose normalized domain already exists in the org (archived or not) is flagged and not imported.
- [x] Data model (Task 1.1): Organization, User (+ auth tables generated by Better Auth's CLI), Membership (role, unique per user+org), Asset, AssetActivity (CREATED/UPDATED/ARCHIVED, `changes` JSON, optional `importJobId`), ImportJob (PREVIEWED/CONFIRMED/FAILED, validated rows and errors stored as JSON, confirmed by/at). Full draft in `docs/data-model.md`; the schema itself is written in Task 1.2/1.3.
- [x] Theme and shadcn/ui (Theme setup): shadcn CLI 4.24.0 (devDependency, provides `shadcn/tailwind.css`), `radix-nova` style on the Radix base; components in `src/components/ui` are edited to match `docs/design.md`. Brand tokens sit verbatim in `:root`; shadcn variables map to them, except `--muted` and `--sidebar`, which are brand names, so their shadcn colors are mapped in `@theme inline` (`--color-muted` → `--raised`). Fonts via `next/font/google` on `<body>` as `--font` / `--mono`. The `dark` class is always on `<html>`. `tw-animate-css` and `lucide-react` were not kept (unused).
- [x] Asset table moved forward (Task 1.3): `Asset` (schema per `docs/data-model.md`) and an org-scoped `assetRepo(ctx)` (findById, list, create, update) exist so the cross-org test can prove org 2 cannot read or modify org 1's data. No asset service or UI yet (Milestone 2). AssetActivity and ImportJob still come in their tasks.
- [x] Better Auth setup (Task 1.3): `better-auth` 1.7.29 (Prisma adapter is bundled), `zod` 4.6.7, both pinned. Core models generated with `npx auth@1.7.29 generate --adapter prisma` and kept verbatim (tables `user`, `session`, `account`, `verification` via `@@map`); only AssetFlow relation fields were added to `User`. The adapter is built in `src/server/db/auth-adapter.ts` so the Prisma guardrail holds. Env: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (server-only). `nextCookies()` is the last plugin so Server Actions can set the session cookie.
- [x] Auth entry points (Task 1.3): sign-up, sign-in, sign-out and create-workspace are Server Actions (`src/actions/`) calling `auth.api.*` through `src/server/services/auth.service.ts`; Better Auth error codes map to plain messages in `src/server/errors.ts`. `/api/auth/[...all]` exists because Better Auth requires it. Sign-in always goes to `/dashboard` (no `?next=`, so no open redirect).
- [x] Route protection (Task 1.3): `src/proxy.ts` (Next 16's renamed middleware) only checks that a session cookie exists, as a fast redirect. The authority is `requireOrgContext()` / `requireUser()` in every protected page, layout component and Server Action, which validate the session against the database. With `cacheComponents` on, every session read sits behind `<Suspense>` (no top-level await in layouts).
- [x] Tests (Task 1.3): Vitest has two projects. `unit` needs no env. `db` (`*.db.test.ts`) loads the test database via `tests/setup/vitest-db.ts`, runs files serially, and cleans up its rows by a per-run tag. `server-only` is aliased to an empty stub in Vitest. CI runs `prisma migrate deploy` against the test database before `npm test`. Playwright passes `BETTER_AUTH_URL=http://localhost:3100` and a per-run random secret.
- [x] Migration files are LF (Task 1.3): `.gitattributes` pins `prisma/migrations/**/*.sql` to `eol=lf`, because Prisma checksums them byte-for-byte and `core.autocrlf` would otherwise change them on checkout.
- [x] Hosting (Task 1.4): Vercel (Hobby). Production deploys only from `main` (`vercel.json` `git.deploymentEnabled`); no PR previews, since they would need their own database and Better Auth origin. Production uses a third Supabase project, `assetflow-prod` (Data API off, RLS backstop as for dev/test). Its `DATABASE_URL`, `DIRECT_URL`, `BETTER_AUTH_SECRET` (own value) and `BETTER_AUTH_URL` (the production origin) live only in Vercel's Production env vars. The Vercel build runs `prisma migrate deploy && next build`, so migrations apply before new code goes live (keep migrations additive). Function region `iad1`; create the prod Supabase project in the nearest region (AWS us-east-1). `GET /api/health` is the public liveness check (database ping, no details). Production URL: https://assetflow-alpha-inky.vercel.app (`BETTER_AUTH_URL` must match it exactly). Database passwords use letters and numbers only (`@`, `*` etc. break connection URLs). (Native Next.js 16 support, GitHub deploys, no Docker.)
- [x] Asset CRUD (Task 2.1): `asset.service.ts` owns the rules; each create/edit/archive runs in `runInTransaction()` (`src/server/db/transaction.ts`, how services open a transaction) and writes its AssetActivity there (CREATED snapshot, UPDATED `{field: {from, to}}` for changed fields only, ARCHIVED). Repositories take an optional transaction client. Services return `ServiceResult` (`NOT_FOUND`/`FORBIDDEN`/`CONFLICT`/`VALIDATION` with field errors) instead of throwing for expected failures. Archived assets are read-only; an edit with no changes writes nothing; another org's asset behaves as not found. `permissions.ts` `can(ctx, action)` exists (archive = ADMIN only); Task 2.4 completes it. Domain format after normalizing: a host with at least one dot, no spaces, optional path, max 253; name max 120, notes max 2000. Success feedback is a `?saved=` banner on the detail page (no toast dependency). shadcn `textarea`, `alert-dialog` and `select` added and restyled to the tokens (select icons are inline SVG; `lucide-react` stays uninstalled). Form polish: `SelectField` wraps the Radix Select and posts its value through a hidden input (Radix items can't use "", so "Unassigned" uses a sentinel that posts ""). The asset form submits via `onSubmit` + `startTransition` rather than `<form action>`, because React resets a form after a form action and Radix Select then drops the user's choice on a failed submit. Form layout: titled sections (Details / Status and owner / Notes) with hairline rules. `/assets` is a minimal active-only list until Task 2.2.
- [x] Asset list (Task 2.2): the view is held in the URL (`q`, `status`, `category`, `assignee` = user id or `unassigned`, `sort` = `updated`|`name`, `dir`, `page`), parsed leniently (bad values fall back to defaults) by `src/lib/validation/asset-list.ts`, which also builds links and omits defaults. Pure query builders live in `src/server/db/repositories/asset-query.ts` (org scope spread last; search text escaped for LIKE, since Prisma `contains` does not escape `%`/`_`). Offset pagination, 25 per page, every sort ends with `id asc` for a stable order; count and page are two parallel reads (no shared snapshot). Search matches name (as typed) or domain (normalized), case-insensitive, unindexed. Archived assets never appear in the list. The filter bar is a GET form to `/assets` that works without JS; with JS it navigates client-side and drops empty fields. Playwright runs 2 workers (more made parallel sign-ups against the hosted test DB time out).
- [x] Activity history (Task 2.3): shown on the asset detail page, oldest first (chronological), in its own `<Suspense>` so the details render first; no pagination. `getAssetHistory(ctx, assetId)` reads through the org-scoped `activityRepo` (another org's asset gives an empty list) and formats with the pure `src/server/services/asset-history.ts`: field and enum labels, assignee ids resolved only against the current org's members (anyone else shows as "Former member"), malformed `changes` JSON shows the entry without details. Created lists the initial values set, Edited shows old → new for changed fields, Archived has no details. Long values are clamped to 3 lines.
- [x] Dashboard (Task 3.1): counts of active assets only (archived excluded, stated on the page). One org-scoped `groupBy(status, category)` in `assetRepo(ctx).countByStatusAndCategory()`, so the total and both breakdowns always agree; the pure `src/server/services/dashboard.ts` lists every status and category in option order (zeros included) with a rounded share for the bar; `getDashboardSummary(ctx)` checks `asset:view`, so ADMIN and MEMBER see the same figures. Bars are plain divs in `--teal`, hidden from assistive tech (the number is the value); no chart library. An empty workspace shows a "No assets yet" panel with a link to create one. No caching, no links from rows to the list.
- [x] CSV import preview (Task 3.2): `POST /api/imports` (multipart, `file` field) → `previewImport(ctx, file)`; nothing is saved except one `ImportJob` (`PREVIEWED`, row counts, `preview` JSON). The route checks the request's `Origin` (Route Handlers don't get Server Actions' CSRF check), uses `getOrgContext()` (null → 401, no redirect), rejects by `Content-Length` before reading, then checks the file's real size. Limits: 1 MB, 1,000 data rows (`src/lib/import.ts`). Parsing is a small in-house RFC 4180 parser (`import-csv.ts`, no dependency): UTF-8 only (BOM ignored, NUL = binary, rejected), blank lines skipped. Fixed header `name, domain, category, status, assignee, notes` in any order and case; `name` and `category` required; unknown, duplicate or unnamed columns reject the file. A file-level problem (not `.csv`, too large, not text, unclosed quote, bad header, no rows, too many rows) rejects the whole file with one message and creates no job. Rows (`import-rows.ts`, pure) use the same `assetInputSchema` and link rules as manual create: category/status accept the value or the label in any case (empty status = `ACTIVE`), assignee is a member's email (case-insensitive), domain taken in the org (archived included, same messages) or repeated earlier in the file is flagged. Row numbers are spreadsheet rows (header = 1); each invalid row lists all its reasons. `/import` (ADMIN; others see a panel) uploads with `fetch` and shows totals plus invalid and valid tables; the nav shows Import only when `can(ctx, "asset:import")`. The app header wraps on narrow screens.

## Conventions
<!-- Fill in after Session 0, e.g. folder structure, naming, commit style -->
- Commit messages: imperative, specific (e.g. "Add organization-scoped asset repository")
