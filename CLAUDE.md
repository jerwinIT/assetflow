# AssetFlow — Project Instructions for Claude Code

## What this project is
AssetFlow is an independently developed portfolio project based on a hypothetical business scenario: a digital marketing agency that needs one reliable place to track business assets (domains, websites, ownership, status, assignments).

**Problem:** Asset information is scattered across spreadsheets and messages. Staff need to see what assets exist, who is responsible, what state each is in, and which need attention.

Use synthetic data and fictional company names only. Never use employer or customer data.

Full reference: `docs/playbook.md`. Parking Lot: `docs/parking-lot.md`. Session notes: `docs/session-log.md`.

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
- Install: `TBD`
- Dev server: `TBD`
- Database migrate/generate (Prisma, against the dev database): `TBD`
- Unit tests: `TBD`
- E2E tests: `TBD`
- Lint/typecheck: `TBD`

## Decisions
<!-- Record each architecture decision here with a one-line reason -->
- [x] Backend approach: Next.js server code, no separate backend service (one app to build, deploy, and keep in sync)
- [x] Database: hosted Supabase PostgreSQL via Prisma only; no local Docker Postgres (faster setup)
- [ ] Test database approach (separate Supabase project vs CI service container): TBD
- [ ] Server Actions vs Route Handlers convention: TBD
- [ ] Auth library: TBD
- [ ] Hosting provider: TBD

## Conventions
<!-- Fill in after Session 0, e.g. folder structure, naming, commit style -->
- Commit messages: imperative, specific (e.g. "Add organization-scoped asset repository")
