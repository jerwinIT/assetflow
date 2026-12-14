# AssetFlow

AssetFlow is one place for a digital marketing agency to track its business assets: domains, websites, hosting and social accounts. It records who is responsible for each one, what state it is in and which need attention.

> This project is an independently developed concept based on a hypothetical business scenario. The workflows and requirements were designed to simulate realistic operational challenges. The application demonstrates my approach to business-process analysis, full-stack development, AI integration, and workflow automation.

All data in this repository and in the demo is synthetic (fictional companies, `.example` domains).

**Live demo:** https://assetflow-alpha-inky.vercel.app — sign up with any email, create a workspace, then import the sample CSV from the Import page. It is a public demo: don't enter real data.

**Case study:** [docs/case-study.md](docs/case-study.md): the problem, scope, key decisions and trade-offs, testing and known limits.

## Screenshots

All data shown is synthetic seed data (the fictional agency Brightline Media).

![Dashboard: what needs attention, counts by status, unassigned assets and recent activity](docs/screenshots/01-dashboard.png)

| | |
| --- | --- |
| ![Asset list filtered to websites](docs/screenshots/02-asset-list.png) | ![Asset detail with its activity history](docs/screenshots/03-asset-detail.png) |
| Asset list with search, filters and sort | Asset detail: properties and activity timeline |
| ![Edit asset form](docs/screenshots/04-edit-asset.png) | ![CSV import preview with valid and invalid rows](docs/screenshots/05-import-preview.png) |
| Edit form | CSV import preview: nothing is saved until you confirm |
| ![Assistant proposal showing current and proposed values](docs/screenshots/06-assistant-proposal.png) | ![Dashboard on a phone-sized screen](docs/screenshots/07-mobile-dashboard.png) |
| Assistant proposal: current → proposed, then Confirm or Cancel | Dashboard at phone width |

## Features

- Email/password sign-up and sign-in, one workspace (organization) per user; nothing is ever visible to another organization.
- Two roles: **Admin** (everything) and **Member** (view, create and edit; no archive, restore or import).
- Assets: create, view, edit, archive and restore (name, domain, category, status, assignee, notes). Domains are normalized and unique per workspace.
- Asset list with search, filters (status, category, assignee), sort, pagination and an Active / Archived switch.
- Asset detail page with the full activity history (who changed what, and when).
- Dashboard built around what needs attention: assets marked Needs attention, the unassigned count and recent activity, plus counts by status and category, each linking to the filtered list.
- CSV import: upload, preview with per-row validation errors, then an explicit confirmation that imports all valid rows or none.
- AI assistant (Claude Haiku): turns a plain-English request ("mark brightline.example as needs attention") into **one** proposed change, which the user reviews and confirms. The model never sees workspace data; the server resolves names, checks permissions and validates the change again before saving. Daily caps limit cost.

## Stack

- Next.js 16 (App Router, Server Actions), React 19, TypeScript, Tailwind CSS 4, shadcn/ui
- PostgreSQL hosted on Supabase, accessed only through Prisma 7 from server code (Supabase is a Postgres host only: no Supabase client, Auth or Data API)
- Better Auth (email/password sessions)
- Anthropic API (`@anthropic-ai/sdk`) for the assistant, with a stub model for development and tests
- Vitest (unit and database tests), Playwright (end-to-end tests)
- GitHub Actions (CI), Vercel (hosting)

## How it works

```mermaid
flowchart TD
  B["Browser"] --> E["Next.js entry points<br/>Server Components, Server Actions,<br/>one Route Handler (CSV upload)"]
  E --> CTX["requireOrgContext()<br/>session → membership"]
  CTX --> Z["zod parse"] --> CAN["can(ctx, action)"] --> SVC["Services<br/>rules, transactions,<br/>activity log"]
  SVC --> REPO["Org-scoped repositories"] --> DB[("Supabase PostgreSQL<br/>via Prisma")]
  SVC -- "assistant: request text only" --> AN["Anthropic API"]
```

Every request takes the same path: the organization comes from the session (never from the browser), input is validated and permissions are checked on the server, and only the repositories touch the database, adding the organization to every query. The assistant's model never sees workspace data; it proposes one change, and the server resolves it, checks it and waits for the user to confirm. More detail, including the assistant's propose → confirm sequence, in [`docs/architecture.md`](docs/architecture.md); the data model diagram is in [`docs/data-model.md`](docs/data-model.md).

## Run it locally

### 1. Prerequisites

- **Node.js 24 or later** and npm (`node --version` must print `v24` or higher; older versions can't run the project's TypeScript scripts).
- Git.
- A free [Supabase](https://supabase.com) account.

On Windows PowerShell, if `npm` fails with "running scripts is disabled on this system", either run `npm.cmd` instead of `npm`, or allow local scripts once:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

### 2. Create two Supabase projects

You need two separate projects: one for development and one for automated tests. Tests reset and reseed their database, so they must never share the dev one.

1. Create a project for development (e.g. `assetflow-dev`) and one for tests (e.g. `assetflow-test`). Use a database password with **letters and numbers only**: characters such as `@` or `*` break connection URLs.
2. In **each** project, turn off the Data API: **Project Settings → Data API → "Enable Data API" off**. The app talks to Postgres only through Prisma; every table also has row-level security enabled with no policies as a backstop.
3. In each project, open **Connect → ORM → Prisma** and note two connection strings:
   - the **transaction pooler** URL (port 6543): this is `DATABASE_URL`, used by the running app;
   - the **session pooler** URL (port 5432): this is `DIRECT_URL`, used by migrations.

   Replace `[YOUR-PASSWORD]` in both with the project's database password.

### 3. Clone and install

```powershell
git clone https://github.com/jerwinIT/assetflow.git
```

```powershell
cd assetflow
```

```powershell
npm install
```

`npm install` also generates the Prisma client. It reports 3 high-severity vulnerabilities: they are one advisory in a build-time dependency of the Prisma CLI, reviewed and accepted in [`docs/gate-d-review.md`](docs/gate-d-review.md). Don't run `npm audit fix --force`: it would downgrade Prisma.

### 4. Environment files

Both files are gitignored. Never commit them.

**`.env`** (development). Copy the example:

```powershell
Copy-Item .env.example .env
```

Then fill in:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | dev project, transaction pooler URL (port 6543) |
| `DIRECT_URL` | dev project, session pooler URL (port 5432) |
| `BETTER_AUTH_SECRET` | at least 32 random characters, e.g. the output of `npx auth@1.7.29 secret` |
| `BETTER_AUTH_URL` | `http://localhost:3000` (already set) |

Leave the assistant lines as they are (`ASSISTANT_ENABLED=false`, `ASSISTANT_MODEL_PROVIDER=stub`). To try the assistant without an API key, set `ASSISTANT_ENABLED=true`: the stub model answers a few fixed phrases (see `src/server/ai/stub.ts`). To use the real model, also set `ASSISTANT_MODEL_PROVIDER=anthropic` and `ANTHROPIC_API_KEY` (use a key from a Claude Console workspace with a spend limit).

**`.env.test.local`** (tests). Create it with only the **test** project's two URLs:

```
DATABASE_URL=<test project, transaction pooler URL>
DIRECT_URL=<test project, session pooler URL>
```

Test tooling reads only this file and refuses to run if it is missing or points at the same database as `.env`.

### 5. Create the tables

```powershell
npx prisma migrate deploy
```

```powershell
npm run db:migrate:test
```

The first applies every migration to the dev database (the Prisma CLI reads `.env`), the second to the test database (it first checks that `.env.test.local` exists and isn't the dev database).

`npm run db:migrate` (`prisma migrate dev`) is for creating new migrations, not for setup. It currently fails on a known issue: see [`docs/parking-lot.md`](docs/parking-lot.md).

### 6. Load the sample data

```powershell
npm run db:seed
```

This creates two fictional agencies (Brightline Media and Harbor & Pine Marketing) with users, assets and history. It is safe to run again: it replaces only its own rows. It refuses to run in production.

### 7. Start the app

```powershell
npm run dev
```

Open http://localhost:3000 and sign in as a seeded user, for example `maya@brightline.example` (Admin) or `theo@brightline.example` (Member). Every seeded user shares one synthetic password, `SEED_PASSWORD` in [`prisma/seed-data.ts`](prisma/seed-data.ts). You can also sign up with a new account, which starts with an empty workspace.

## Tests

All tests use the test database from `.env.test.local`, never the dev one.

```powershell
npm test
```

Runs Vitest once: the `unit` project (no database) and the `db` project (`*.db.test.ts`, against the test database; it cleans up its own rows). One project only: `npx vitest run --project unit`.

End-to-end tests need a browser once:

```powershell
npx playwright install chromium
```

```powershell
npm run test:e2e
```

Playwright reseeds the test database, builds the app and serves it on port 3100 (it never reuses a dev server), then runs the main user journeys in Chromium, including the assistant with the stub model. The build takes a few minutes.

Also available: `npm run lint`, `npm run typecheck`, `npm run build`.

CI (GitHub Actions) runs lint, typecheck, `npm test` and the e2e suite on every pull request and push to `main`, using the repository secrets `TEST_DATABASE_URL` and `TEST_DIRECT_URL` for the test database.

### Retake the screenshots

`scripts/screenshots.ts` signs in as the seeded admin on a local dev server and saves the images above to `docs/screenshots/`. It refuses any address other than localhost. Seed the dev database, start the app with the stub assistant on port 3001, then run the script in a second terminal:

```powershell
npm run db:seed
```

```powershell
npx dotenv-cli --no-expand -v ASSISTANT_ENABLED=true -v ASSISTANT_MODEL_PROVIDER=stub -v BETTER_AUTH_URL=http://localhost:3001 -- next dev -p 3001
```

```powershell
npm run screenshots
```

It leaves one previewed import and one unconfirmed assistant proposal in the dev database (no asset changes); the next `npm run db:seed` removes them.

## Deployment

- **Hosting:** Vercel. Production deploys only from `main` (`vercel.json`); there are no preview deployments.
- **Database:** a third Supabase project for production, set up like the others (Data API off, letters-and-numbers password).
- **Build:** `prisma migrate deploy && next build`, so migrations apply before new code goes live.
- **Environment variables** (Vercel, Production environment only): `DATABASE_URL`, `DIRECT_URL` (production project), `BETTER_AUTH_SECRET` (its own value), `BETTER_AUTH_URL` (the production origin, exactly), and for the assistant `ASSISTANT_ENABLED=true` and `ANTHROPIC_API_KEY`. Variable changes take effect only on a new deployment.
- **Health check:** `GET /api/health`.

## Project docs

- [`docs/case-study.md`](docs/case-study.md): the case study (problem, decisions, evidence, limits)
- [`docs/architecture.md`](docs/architecture.md): folder structure, layers, organization scoping
- [`docs/data-model.md`](docs/data-model.md): Prisma schema and data rules
- [`docs/design.md`](docs/design.md): design tokens and UI rules
- [`docs/assetflow-milestone-plan.md`](docs/assetflow-milestone-plan.md): milestones and tasks
- [`docs/gate-c-review.md`](docs/gate-c-review.md) and [`docs/gate-d-review.md`](docs/gate-d-review.md): assistant safety review and security/production review
- [`docs/session-log.md`](docs/session-log.md): work log
- [`docs/parking-lot.md`](docs/parking-lot.md): ideas deliberately left out
- [`CLAUDE.md`](CLAUDE.md): project rules and the decision record
