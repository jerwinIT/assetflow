# AssetFlow — Milestone Plan (no calendar)

You move to the next milestone when its exit condition is met and its checklist is honestly complete, not when a date arrives. This replaces `week-1-plan.md`.

**Rules that still apply:** 3–5 tasks per milestone, acceptance criteria before coding, plan before multi-file changes, Parking Lot for new ideas, no skipping tests.

**Per-task loop:** paste prompt → read the plan → approve → implement with tests → review the diff → click through the app → commit → `/clear`.

**End of every session:** fill in `docs/session-log.md`.

---

## One-time repo setup
1. Create a GitHub repo `assetflow` and clone it.
2. Add `CLAUDE.md` to the root.
3. Create `docs/playbook.md`, `docs/parking-lot.md`, `docs/session-log.md`.
4. Commit: "Add project instructions and playbook".
5. Open the repo folder in Claude Code.

---

# Milestone 1 — Foundation and auth

**Outcome:** A user can sign in to their own organization workspace, and a test proves another organization cannot see their data.

**Exit condition:** App runs locally with one command, CI is green, auth works, the isolation test passes, and `CLAUDE.md` has real Commands and Decisions filled in.

### Task 1.1 — Architecture and data model (plan mode, no code)
```
Read CLAUDE.md and docs/playbook.md. Do NOT write feature code or install anything yet.

TASK: Propose the architecture and data model for the AssetFlow MVP.
Give me:
1. Recommended folder structure.
2. How to structure Next.js server code (no separate backend): a server-only layer for business logic and data access, and a recommendation for Server Actions vs Route Handlers with trade-offs; ask me to choose.
3. Prisma schema draft: Organization, User, Membership (role), Asset, AssetActivity, ImportJob. Fields and relations.
4. A concrete way to enforce organizationId scoping in one central place.
5. Auth library recommendation with trade-offs.
6. Assumptions and open questions.

ACCEPTANCE CRITERIA: everything traces to the MVP list; no new features or unneeded dependencies.
OUT OF SCOPE: AI assistant, reminders, exports, CSV implementation details beyond the ImportJob model.
```
**Done when:** you understand and agree with each decision and have recorded them in `CLAUDE.md`.

### Task 1.2 — Scaffold, database, CI
```
TASK: Scaffold the project using the decisions in CLAUDE.md. Short plan first; wait for approval.

ACCEPTANCE CRITERIA:
- App starts with one documented command
- Prisma connects to my Supabase PostgreSQL (pooled URL for the app, direct URL for migrations; check current docs) and the first migration runs
- .env.example lists variable names only; .env is gitignored; no secrets in the repo
- A plan for a SEPARATE test database so automated tests never touch dev data. Propose options (separate Supabase project vs CI service container) and ask me to choose
- Vitest and Playwright installed, each with one passing trivial test
- GitHub Actions runs lint, typecheck, unit tests (secrets stored in GitHub, not in files)
- Commands section of CLAUDE.md filled in with real commands
OUT OF SCOPE: auth, asset features, Docker, Supabase Auth/client/Storage, styling beyond a placeholder page
```

**Before this task (you do this, not Claude):** create a Supabase project for development and keep the database password and connection strings in `.env` only. Do not paste them into the Claude Code chat. Ask Claude to list the variable names it needs in `.env.example`, then fill in the values yourself.

### Task 1.3 — Auth and organization boundary
```
TASK: Implement sign-in and the organization/workspace boundary. Plan first; wait for approval.

ACCEPTANCE CRITERIA:
- A new user can sign up/in and lands in their own organization workspace
- Protected routes redirect unauthenticated users
- One central mechanism scopes data access by organizationId
- Server-side validation with understandable errors
- Test proving user A (org 1) cannot read or modify org 2 data
- Loading, error, and failure states on auth screens
OUT OF SCOPE: password reset, social logins, invitations, billing, role management UI
```
**Verify yourself:** create two users in two orgs and try to reach one's data from the other. Ask Claude to review its own diff and try to bypass the scoping.

### Optional Task 1.4 — Early deploy
Deploy the skeleton (sign-in page and health check) to your hosting provider. Your playbook says to deploy a working version early, and it surfaces environment problems while they're cheap. Skip if it would stall you.

---

# Milestone 2 — Core asset workflows

**Outcome:** A user can fully manage assets, find them, and see what changed.

**Exit condition (Gate A, partly B):** create, view, edit, archive, search, filter, sort, and paginate all work end-to-end with synthetic data; every important change writes an audit entry; basic role checks are enforced.

### Task 2.1 — Asset CRUD with audit entries
```
TASK: Build asset create, detail view, edit, and archive end to end (UI, API, database). Plan first; wait for approval.

ACCEPTANCE CRITERIA:
- Create/edit with name/domain, category, status, assignee, notes
- Archive instead of hard delete; archived assets are excluded from default views
- Server-side validation with clear messages shown in the UI
- Every create/edit/archive writes an AssetActivity record in the same transaction
- Assets always belong to the user's organization (tests cover scoping)
- Loading, empty, success, failure states handled
OUT OF SCOPE: list search/filter/pagination, dashboard, CSV import, activity history UI
```

### Task 2.2 — List with search, filter, sort, pagination
```
TASK: Build the asset list. Plan first; wait for approval.

ACCEPTANCE CRITERIA:
- Search by name/domain; filter by status, category, assignee
- Sort by at least name and last updated
- Server-side pagination with a stable ordering
- Filters/search reflected in the URL so views can be shared
- Empty-result and error states handled
- Tests for query logic and organization scoping
OUT OF SCOPE: saved views, bulk actions, exports
```

### Task 2.3 — Activity history on the detail page
```
TASK: Show the audit/activity history on the asset detail page. Plan first.

ACCEPTANCE CRITERIA:
- Chronological history: who, when, what changed (old → new values for edits)
- Only the asset's own organization's history is readable
- Empty and loading states handled
- Test confirming entries appear after create, edit, archive
OUT OF SCOPE: undo/revert, history export
```

### Task 2.4 — Roles and permission checks
```
TASK: Enforce basic role permissions. Plan first.

ACCEPTANCE CRITERIA:
- Define a small role set (e.g. admin, member) in CLAUDE.md before coding
- Server enforces which roles can create, edit, archive, and import
- UI hides or disables actions the role cannot perform, but the server is the authority
- Tests for allowed and denied cases
OUT OF SCOPE: custom roles, invitation flows, permission UI
```

---

# Milestone 3 — Dashboard, CSV import, and reliability

**Outcome:** The MVP is complete and trustworthy.

**Exit condition (Gate A and B):** the full MVP acceptance checklist in `docs/playbook.md` section 4 passes locally, with automated tests on the main journey.

### Task 3.1 — Dashboard
```
TASK: Build the dashboard. Plan first.

ACCEPTANCE CRITERIA:
- Total assets, assets by status, assets by category (archived excluded, stated in the UI)
- Counts computed in organization-scoped queries
- Test comparing dashboard values to seeded data
- Empty-organization state handled
OUT OF SCOPE: charts beyond simple counts/bars, date-range analytics, historical metrics
```

### Task 3.2 — CSV import: parse, validate, preview (server)
```
TASK: Implement the CSV import preview step. Plan first.

ACCEPTANCE CRITERIA:
- Upload a CSV; server parses and validates each row with the same rules as manual create
- Response lists valid rows and invalid rows with row numbers and reasons
- Nothing is saved at this step; an ImportJob records the preview
- File size and row-count limits; malformed files rejected with clear errors
- Tests for valid, invalid, empty, and oversized files
OUT OF SCOPE: column-mapping UI, updating existing assets via import, scheduled imports
```

### Task 3.3 — CSV import: confirm and commit
```
TASK: Implement confirmation and saving for CSV import. Plan first.

ACCEPTANCE CRITERIA:
- User must explicitly confirm after seeing the preview
- Valid rows save in one transaction; each creates an audit entry
- Duplicate handling rule stated and tested
- Import cannot be confirmed twice or by another organization
- Success and failure states shown in the UI
OUT OF SCOPE: partial-import recovery tooling, rollback UI
```

### Task 3.4 — Seed data and main-journey E2E test
```
TASK: Add synthetic seed data and a Playwright test of the main journey. Plan first.

ACCEPTANCE CRITERIA:
- Seed script creates fictional agency data (two organizations, varied assets)
- Playwright test: sign in → create asset → search → edit → archive → check dashboard → see activity entry
- Test runs in CI
OUT OF SCOPE: cross-browser matrix, visual regression
```

### Task 3.5 — Reliability review (Gate B)
Ask Claude to review the whole codebase against the Definition of Done and the MVP acceptance checklist. Prompt:
```
Review the repo against the Definition of Done in CLAUDE.md and the MVP acceptance checklist in docs/playbook.md section 4. Do not change code. List each checklist item as met / partly met / not met with evidence (file or test). Then list the highest-risk gaps, especially around organization isolation, validation, and error handling.
```
Then verify the findings yourself and fix gaps before moving on.

---

# Milestone 4 — AI assistant (Gate C)

**Outcome:** A signed-in user types a plain-language request (e.g. "mark brightline-shop.example as needs attention and assign it to Leo"). The assistant proposes one structured action; the user sees old → new for each field and confirms; the existing asset services execute it. Nothing changes without that confirmation.

**Exit condition (Gate C):** every AI-proposed action passes server-side schema validation, name resolution inside the user's organization, a `can()` permission check, a stored proposal and an explicit user confirmation before anything is written; a proposal can be confirmed only once; automated tests cover rejected model outputs (malformed, unknown fields, out-of-enum values, another org's asset or member, MEMBER attempting archive, expired or reused proposals); the CI e2e suite runs the flow with a stubbed model and no API key; production cost is bounded by a feature flag and hard usage caps.

**Reminders:** not in this milestone (no renewal date in the data model; scheduled jobs need the owner's approval). Parked.

### Task 4.1 — Assistant design (plan mode, no code)
```
Read CLAUDE.md (Decisions: Server Actions, Layering, Organization scoping, Roles, CSV import preview/confirm), docs/architecture.md and docs/data-model.md. Do NOT write code or install anything.

TASK: Design the AI assistant for Milestone 4 (Gate C). Give me:
1. The action set the assistant may propose, with one strict zod schema per action, reusing assetInputSchema field rules. Recommend which of create / update / archive / restore are in, and whether a proposal holds one action or several (bulk).
2. How the model refers to assets and people: names/domains/emails as text, which the server resolves inside the user's org only; or ids sent to the model. What happens on zero or several matches.
3. What data is sent to the model (request text, schema, any org data?) and why; the prompt-injection surface that follows.
4. Provider and model options with trade-offs (cost per request, structured-output support, SDK vs plain fetch, data retention terms). Check current official docs for prices and model ids; do not guess. Ask me to choose.
5. The stored proposal: a new model (fields, statuses, expiry, RLS) vs reusing ImportJob; how AssetActivity links to it; how history labels assistant changes.
6. Permission rules: who may use the assistant; when can() is checked (at proposal and again at confirm).
7. Confirm semantics: once only, expiry, stale-data rule when the asset changed after the proposal, and how confirm calls the existing services inside one transaction.
8. Limits: request length, output tokens, timeout, per-user and global daily caps, feature flag, provider-side spend limit; where the API key lives.
9. How tests and CI stub the model without a key.
10. Assumptions and open questions.

ACCEPTANCE CRITERIA: every decision traces to Gate C; no dependency installed; options named with trade-offs; decisions recorded in CLAUDE.md only after I approve.
OUT OF SCOPE: implementation, reminders, report export, autonomous or scheduled AI actions, chat history/conversation memory, answering free-form questions about data.
```
**Done when:** you agree with each decision and it is recorded in `CLAUDE.md`, `docs/data-model.md` and `docs/architecture.md`.

**Status (2026-12-07): done.** Decisions approved and recorded in `CLAUDE.md` → Decisions → "AI assistant: …" (actions and validation, references and data sent, provider, stored proposal, permissions, confirm, limits and key, model stub), `docs/data-model.md` (`AssistantProposal`, `AssetActivity.proposalId`) and `docs/architecture.md`. Provider: Anthropic Claude Haiku 5.5 via `@anthropic-ai/sdk` (added in Task 4.2).

### Task 4.2 — Proposal pipeline (server) with rejected-output tests
```
TASK: Implement the proposal step per CLAUDE.md's assistant decisions. Plan first; wait for approval.

ACCEPTANCE CRITERIA:
- An entry point (requireOrgContext → zod parse of the request text → can() → service) sends the request to the model through a small server-only client with a real and a stub implementation
- Model output is treated as untrusted: parsed and validated against the strict action schema (unknown fields, unknown actions and out-of-enum values rejected) before anything else happens
- Asset and member references resolve inside the user's org only; another org's domain or email behaves as not found; ambiguous or missing matches produce a non-confirmable proposal with a plain reason
- can() is checked for the proposed action (e.g. MEMBER + archive → refused with a plain message)
- The proposal is stored with old and new values, its status and the model/usage metadata; nothing touches Asset or AssetActivity
- Tests (unit + db, stubbed model): malformed JSON, empty/refusal output, unknown fields, wrong types, more actions than allowed, other org's asset and member, MEMBER archive, archived-asset edit, domain conflict, request too long
OUT OF SCOPE: confirm/execute, UI beyond what's needed to call it, usage caps (4.4), real-provider e2e
```

**Status (2026-12-07): done.** `proposeAction` → `proposeAssistantAction` stores every request as an `AssistantProposal` (PENDING → PROPOSED / BLOCKED / ERROR) without touching assets or history. `@anthropic-ai/sdk` 1.17.0 pinned; stub client for tests and Playwright. No UI yet (Task 4.3). Details in `CLAUDE.md` → "AI assistant: proposal pipeline (Task 4.2)".

### Task 4.3 — Review, confirm and execute
```
TASK: Build the assistant screen and the confirm step. Plan first; wait for approval.

ACCEPTANCE CRITERIA:
- The user enters a request and sees the proposal: the action, the target asset, and old → new per field (or the reason it can't be confirmed)
- Confirm and Cancel; only the proposal id comes from the client
- Confirm re-validates the stored action, re-checks can() and org scope, and executes through the existing asset service rules, so validation and the activity entry come from the same code as the manual forms
- Once only (conditional status update, as in import confirm); expired, cancelled, other-org and already-confirmed proposals can't be confirmed
- If the asset changed since the proposal (stale-data rule from 4.1), nothing is saved and the user is told to ask again
- Asset history shows the change as made via the assistant
- Loading, empty, success and failure states; nav link follows can()
- db tests: confirm twice, concurrent confirm, stale asset, role changed to MEMBER before an archive confirm, cross-org
OUT OF SCOPE: undo, editing a proposal before confirming, bulk actions (unless 4.1 put them in), chat history
```

**Status (2026-12-07): done.** `/assistant` screen (request → proposal with old → new → Confirm / Cancel), nav link behind the flag and `can()`. Confirm claims the proposal once (conditional update), locks the asset row, applies the stale rule and runs the asset service's transaction cores, so validation and history come from the form code; history shows "via the assistant" (`AssetActivity.proposalId`). E2E for the assistant comes in Task 4.5. Details in `CLAUDE.md` → "AI assistant: screen and confirm (Task 4.3)".

### Task 4.4 — Limits, feature flag, failure states, AI action log
```
TASK: Make the assistant safe to run and cheap to leave on. Plan first; wait for approval.

ACCEPTANCE CRITERIA:
- Feature flag (server env); when off, the screen explains it's disabled and the entry points refuse without calling the model
- Per-user and global daily request caps stored in the database (counted before the model call); request length and max output tokens enforced; model-call timeout
- Provider errors, timeouts, caps and refusals map to plain messages (no provider text shown to the user)
- Every request is recorded in the proposal log (who, when, outcome, model, tokens, latency, error code); server logs carry no request text or keys
- API key is server-only, listed in .env.example, absent from CI
- Tests for cap reached, flag off, timeout, provider error
OUT OF SCOPE: billing, per-org plans, an admin usage dashboard, IP-based limits
```

**Status (2026-12-08): done.** Per-user (20) and global (200) daily caps per UTC day, counted from `AssistantProposal` before the model call; a capped request is logged as `ERROR` (`DAILY_LIMIT_USER` / `DAILY_LIMIT_GLOBAL`) with a plain message and doesn't count toward the caps. The flag, length and token limits, timeout and error codes came from Tasks 4.2–4.3; the real provider client's error mapping is now tested with a fake fetch. Details in `CLAUDE.md` → "AI assistant: daily caps and failure mapping (Task 4.4)".

### Task 4.5 — E2E with a stubbed model and Gate C review
```
TASK: Cover the assistant in Playwright and review it against Gate C. Plan first.

ACCEPTANCE CRITERIA:
- The stub model is selectable only outside production (refuses like the seed does) and returns canned outputs, including malformed ones
- E2E: admin asks → sees old → new → confirms → asset and history updated; cancel changes nothing; second confirm refused; MEMBER archive request refused; malformed model output shows a plain error
- Runs in the CI e2e job with no API key
- Gate C review: each assistant entry point listed with evidence (file/test) for schema validation, org scoping, can() at propose and confirm, confirmation, once only, logging; gaps fixed
- One manual run against the real provider on dev, noted in the session log
OUT OF SCOPE: model quality evals, cross-browser, load testing
```

**Status (2026-12-08): done.** `tests/e2e/assistant.spec.ts` (stub model, fresh workspaces, CI with no key) covers ask → old → new → confirm with history, cancel, a replayed confirm refused by the server, MEMBER archive refused, and malformed output. `docs/gate-c-review.md` lists every entry point with file and test evidence; three gaps were fixed: logging (proposal id and code), the provider schema (a nullable enum the real API rejected), and `next dev` logging Server Action arguments. Manual run on dev against Haiku 5.5: 8 requests, about 2,100 in / 60 out tokens and under 2 s each (about $0.00024 per request). Details in `CLAUDE.md` → "AI assistant: e2e, Gate C review and the real-provider run (Task 4.5)".

### Production cost (decision: A now, B at Gate D)
The public demo has open sign-up and every model call costs money.

| Option | Cost risk | Demo value |
| --- | --- | --- |
| A. Assistant off in production until Gate D (flag off; demo locally and in the video) | None | Lower until Gate D |
| B. On in production behind a global daily cap and a provider-side spend limit | Bounded however many accounts sign up | High |
| C. Move "protect demo sign-up" into Milestone 4 | Cuts junk accounts but does not bound cost by itself | Same as B |
| D. On only for seeded demo orgs | Bounded, but the demo password is public, so caps are still needed | Medium |

Plan: Task 4.4 builds the per-user and global daily caps and the flag; the owner sets a monthly spend limit in the provider console. The assistant stays off in production until Gate D, where turning it on (B) is a config decision. The global cap bounds cost, so "protect demo sign-up" stays parked for Milestone 5.

### Starting assumptions for Task 4.1 (confirm or change there)
- One action per proposal, no bulk (parked).
- Action set: create, update, archive (archive ADMIN-only via `can()`); restore optional.
- The model receives no org data, only the request text and the action schema; it names assets by name/domain and people by name/email, and the server resolves them inside the org. Asset notes never reach the prompt, and the model never sees ids.
- Both roles may use the assistant; it can only propose what the role could do by hand.
- Proposals expire after a short window (e.g. 15 minutes).
- A new `AssistantProposal` table (RLS on) and an optional link on `AssetActivity`, like `importJobId`.
- The one new dependency (an LLM SDK, or none with plain `fetch`) is chosen in 4.1 and added in 4.2.

### Open questions (answer in Task 4.1)
1. Is single-action-only acceptable for Gate C?
2. Should the assistant also *find* assets by proposing a list filter (no write)? Default: out.
3. Provider: Anthropic (Claude Haiku/Sonnet), OpenAI, or a provider-agnostic SDK (e.g. Vercel AI SDK)?
4. Production: A as planned, or B now?
5. The owner sets a provider-side monthly spend limit (dashboard setting).

**Answered in Task 4.1 (2026-12-07):** the starting assumptions hold, with restore **in**. (1) Yes, one action per proposal; bulk stays parked. (2) Out. (3) Anthropic Claude Haiku 5.5 (`claude-haiku-5-5`) via `@anthropic-ai/sdk`. (4) A: off in production until Gate D. (5) Still the owner's step: set the monthly limit in the Claude Console on an AssetFlow-only workspace and key before a real key is used. Also decided: only the requester may confirm or cancel; caps 20 per user and 200 global per UTC day; 15-minute expiry; a unique first name matches a person.

---

# Milestone 5 — Deployment (Gate D)

**Outcome:** A stranger can open the public demo, sign up, load realistic synthetic data and try every MVP flow, including the assistant; a developer can clone the repo and run it from the README alone; no secret is exposed in the repo, its history, the client bundle or the logs.

**Exit condition (Gate D):** the production URL passes the smoke checklist (Task 5.5); a fresh clone set up by following the README word for word runs the app and the tests (Task 5.4); `docs/gate-d-review.md` shows the secrets, dependency and production-config checks with evidence and no open gaps; the parked Gate D items each have a recorded decision.

**Starting point (2026-12-08):** production already deploys from `main` (Task 1.4) and passed a manual smoke test on 2026-12-06. There is no README. Production has no demo data (the seed refuses to run on Vercel), so a visitor lands in an empty workspace. The assistant is off in production (decision A). The shadcn `cn` helper comes from the npm package `cn` (0.5.2) rather than `clsx` + `tailwind-merge`; verify it in Task 5.1.

**Decisions (approved 2026-12-08):**
1. **Demo data:** open sign-up with an empty workspace, plus a synthetic sample CSV visitors can download from the Import page. No shared demo account (public password, vandalism, needs a reset job) and no "fill my workspace" button (new feature).
2. **Sign-up spam:** a global daily sign-up cap counted from `user.createdAt` (like the assistant caps; no new table, no CAPTCHA, no dependency), plus a short "demo: don't enter real data" notice. Per-IP limits stay parked.
3. **Assistant in production:** on (option B) with the existing caps (20 per user, 200 global per UTC day), after the owner sets a monthly spend limit in the Claude Console.
4. **Other parked Gate D items:** sign-in throttle by IP, fuller server error logs and scheduled reminders stay parked.

### Task 5.1 — Gate D security review
```
TASK: Review the repo and production configuration for exposed secrets and deployment risks. Review first, list findings, then fix gaps after I approve.

ACCEPTANCE CRITERIA:
- Whole git history scanned for secrets (git log -p with patterns for connection URLs, keys, tokens, passwords other than the committed seed password); no new tool
- The built client bundle contains no server env names or values (only intentionally public ones, if any)
- npm audit run and each finding judged; the `cn` package verified (publisher, source, what it does) or replaced
- Owner confirms for assetflow-prod: Data API off, RLS on every table (including the Milestone 4 tables), Vercel env vars set for Production only, prod DB password letters and digits only
- Server logs carry no request text, emails, connection strings or keys
- The four parked Gate D items reviewed and decided in docs/parking-lot.md
- Results with evidence in docs/gate-d-review.md
OUT OF SCOPE: penetration testing, new security headers or tooling unless a finding requires it, IP-based limits
```

**Status (2026-12-08): done.** No secrets found in git history, the client bundle or the logs. `cn` verified. The `effect` advisory in Prisma CLI tooling was accepted (F1). RLS on `_prisma_migrations` was fixed with a migration and a db test that checks every `public` table (F2). The owner confirmed the dashboard settings and revoked the dev Anthropic key (F3). Details in `docs/gate-d-review.md`.

### Task 5.2 — Demo data and sign-up protection
```
TASK: Make the public demo usable and bound its abuse. Plan first; wait for approval.

ACCEPTANCE CRITERIA:
- A synthetic sample CSV (fictional names, .example domains, every category and status, some invalid rows to show validation) downloadable from the Import page
- Global daily sign-up cap per UTC day counted from user.createdAt, checked on the server before calling Better Auth; over the cap → plain message, no account created; default set in code, overridable by server env (tests raise it)
- A short demo notice ("demo: don't enter real data") on the public pages
- Tests: cap reached, cap not reached, sample CSV previews with the expected valid/invalid counts
OUT OF SCOPE: CAPTCHA, email verification, IP limits, shared demo account, scheduled cleanup of demo accounts
```

**Status (2026-12-09): done.** `public/samples/assetflow-sample.csv` (12 rows: 9 valid covering every category and status, 3 invalid) is linked from the Import page. Sign-up is capped at 50 new accounts per UTC day (`SIGN_UP_DAILY_CAP` overrides it), checked before Better Auth is called. The demo notice is on the landing, sign-in, sign-up and onboarding screens. Lint, typecheck, `npm test` (325) and `npm run test:e2e` (30) passed.

### Task 5.3 — Assistant on in production
```
TASK: Turn the assistant on in production (decision B). Plan first.

ACCEPTANCE CRITERIA:
- Owner sets a monthly spend limit in the Claude Console on an AssetFlow-only workspace and key, then sets ANTHROPIC_API_KEY and ASSISTANT_ENABLED=true in Vercel Production only (ASSISTANT_MODEL_PROVIDER unset or anthropic; no stub variables)
- Verified the stub cannot run on Vercel and the caps are the defaults
- One real request proposed and confirmed on production; history shows "via the assistant"
- CLAUDE.md and .env.example updated (production no longer off)
OUT OF SCOPE: model changes, prompt changes, higher caps
```

**Status (2026-12-09): done.** The owner set up an AssetFlow-only Claude Console workspace and key with a monthly spend limit, then `ANTHROPIC_API_KEY` and `ASSISTANT_ENABLED=true` in Vercel Production only. Tests show the stub can't run on Vercel and the caps are the defaults. One real request was proposed and confirmed on production with "via the assistant" in the history. Fixed on the way: the Task 5.1 variables were scoped to Production and Preview; all are Production only now. Details in `docs/gate-d-review.md` section 9.

### Task 5.4 — README and stranger-setup test
```
TASK: Write the README and prove a stranger can follow it. Plan first.

ACCEPTANCE CRITERIA:
- README: what AssetFlow is (with the portfolio disclosure), demo URL, stack, features, local setup (Node 24, two Supabase projects with the Data API off, .env and .env.test.local, migrate, seed, dev server, sign-in as a seeded user), tests (unit, db, e2e), deployment notes (Vercel, prod Supabase, env vars), project docs links
- A fresh clone in a scratch folder set up by following the README word for word: install, migrate, seed, dev server, npm test, npm run test:e2e; every step that fails is fixed in the README
- No secret values in the README
OUT OF SCOPE: screenshots, demo video, case study, architecture diagram (Gate E)
```

**Status (2026-12-09): done.** `README.md` followed word for word in a fresh clone on a second machine: install, migrate, seed, dev server and sign-in, `npm test` (327), `npm run test:e2e` (30). Two fixes: `dotenv-cli` in scripts (F5) and `npx prisma migrate deploy` for dev setup (F4, `migrate dev` parked). Details in `docs/gate-d-review.md` section 10.

### Task 5.5 — Production smoke test and Gate D sign-off
```
TASK: Check the live demo end to end and close Gate D.

ACCEPTANCE CRITERIA:
- On the production URL: /api/health ok; sign up → onboarding → import the sample CSV (preview, confirm) → search, edit, archive, restore → dashboard figures match → assistant request confirmed → sign out; no console errors
- Sign-up cap message seen (in tests; not by flooding production)
- docs/gate-d-review.md completed; session log and milestone review written
OUT OF SCOPE: load testing, uptime monitoring, custom domain
```

**Status (2026-12-09): done.** The whole checklist passed on the production URL as a new user (owner typed the credentials and picked the CSV file; everything else driven and checked in the browser pane): health ok, sign-up → onboarding, sample CSV preview 12/9/3 → import 9, search, edit, archive, restore, dashboard figures equal to the imported rows plus the changes, one real assistant request confirmed ("via the assistant"), sign-out; no console errors. Sign-up cap message: 8 tests passed, and seen in the sign-up form on a local server with `SIGN_UP_DAILY_CAP=0`. Gate D passed. Details in `docs/gate-d-review.md` section 11.

### Milestone 5 review (2026-12-09)

- [x] **Demonstrated the outcome end to end:** a stranger can sign up on the public demo, import the sample CSV and use every MVP flow including the assistant (Task 5.5); a fresh clone runs from the README alone (Task 5.4); no secret in the repo, its history, the client bundle or the logs (Task 5.1).
- [x] **Every acceptance criterion honestly checked:** 5.1–5.5 each have evidence in `docs/gate-d-review.md`. Two things were done differently from the plan and are recorded: the owner, not Claude, typed production passwords and picked the upload file; the sign-up cap message was seen in tests and on a local server, not on production (as the task said).
- [x] **New ideas moved to the Parking Lot:** `prisma migrate dev` shadow-database fix (F4). Sign-in throttle by IP, per-IP sign-up limits, fuller server error logs and scheduled reminders stay parked.
- [x] **Proceed:** Gate D passed. Next is Milestone 6 (Gate E, portfolio). Known limits carried forward: F1 (`effect` advisory in Prisma CLI tooling, recheck on the next Prisma 7.x patch), F4 (fix before the next new migration), the global sign-up and assistant caps can be used up by one person, and smoke-test workspaces stay in production (no deletion).

---

# Milestone 6 — Portfolio (Gate E)

**Outcome:** someone reading the repo or opening the live demo understands in about five minutes what AssetFlow does, how it is built and why: real screenshots, a short demo, diagrams and an honest case study.

**Exit condition (Gate E):** the README shows screenshots, the live demo URL, the architecture diagram and a link to the case study; `docs/case-study.md` is complete with the disclosure text; every link and image renders on GitHub; the milestone review is written. Then, and only then, start the next project (DomainOps since 2026-12-10, see the Milestone 6 review; LeadPilot after it).

**Decisions (approved 2026-12-10):**
1. **Screenshot data:** local dev with the seed data (Brightline Media: several members, real history), not production, whose workspaces are new and nearly empty.
2. **Demo:** ~~the owner records a narrated 2–3 minute video~~ **changed 2026-12-10 (Task 6.3): no recorded video.** The owner demos AssetFlow live on request (to an employer or anyone interested), on the public demo or locally with the seed data. The playbook's "short demo" is met by the public demo URL in the README plus these live walkthroughs. The owner's preparation (talk track, commands, sample files, Q&A, troubleshooting) is a private kit kept out of the repository.
3. **AI-assisted development** is disclosed in the case study in one factual line (built with Claude Code under the owner's rules, plans and reviews; the repo already shows it).
4. **Sidebar app shell** (parked "review at Gate E polish"): stays parked.
5. **Case study** lives in the repo as Markdown; a portfolio website is out of scope.

**Out of scope for the milestone:** new features, the sidebar redesign, a portfolio site, a custom domain, analytics, video editing tools.

### Task 6.1 — Architecture and data-model diagrams
```
TASK: Add diagrams that explain the system. Mermaid only (GitHub renders it; no tooling).

ACCEPTANCE CRITERIA:
- Architecture diagram: browser → proxy → Server Action / Route Handler → requireOrgContext → zod → can() → service → org-scoped repository → Prisma → Supabase, with Anthropic beside the assistant, Vercel and CI around it; in README and docs/architecture.md
- Assistant propose → confirm sequence diagram in docs/architecture.md
- ER diagram of the app tables (Better Auth tables brief) in docs/data-model.md
- Every table, relation and step checked against prisma/schema.prisma and the code; diagrams render without errors
OUT OF SCOPE: diagram tooling or images, code changes
```

**Status (2026-12-10): done.** Mermaid diagrams: a short request-path flowchart in the README; the full system overview (proxy, entry points, `requireOrgContext` → zod → `can()` → services → org-scoped repositories → Prisma → Supabase, the ModelClient → Anthropic, GitHub/CI/Vercel) and the assistant propose → confirm sequence in `docs/architecture.md`; an ER diagram of the tables as built in `docs/data-model.md`. Checked against `prisma/schema.prisma`, `src/proxy.ts`, `api/imports/route.ts` and the assistant services; all four parsed and rendered with Mermaid 11 (one fix: a `;` in a sequence-diagram note ends the statement). GitHub rendering is checked again in Task 6.5.

### Task 6.2 — Screenshots
```
TASK: Capture real screenshots reproducibly and show them in the README.

ACCEPTANCE CRITERIA:
- A committed script using Playwright's chromium API (no new dependency) against a local dev server with seed data, signing in as the seeded admin
- 1440×900 PNGs in docs/screenshots/: dashboard, filtered asset list, asset detail with history, edit form, import preview (sample CSV), assistant proposal (stub model), one mobile-width view
- README gallery; how to retake them documented
OUT OF SCOPE: UI changes, image editing, production screenshots
```

**Status (2026-12-10): done.** `scripts/screenshots.ts` (`npm run screenshots`, Node's built-in TypeScript, `chromium` from `@playwright/test`; localhost only) signs in as the seeded admin on the `dev-assistant-stub` server and writes 7 PNGs (536 KB) to `docs/screenshots/`: dashboard, asset list filtered to websites, asset detail with history (full page), edit form, sample CSV import preview (12 / 9 / 3), assistant proposal (stub phrase, Status Needs attention → Active), dashboard at 390 px. README: Screenshots gallery near the top and "Retake the screenshots" under Tests. Each image reviewed; lint and typecheck pass; no server errors during the run.

### Task 6.3 — Short demo
```
TASK: A 2–3 minute narrated walkthrough of the live demo.

ACCEPTANCE CRITERIA:
- Claude writes the script and shot list (problem → sign up → import → list/detail → assistant → dashboard)
- Owner records on production (types the password, picks the file) and uploads it
- Link added to the README and checked
OUT OF SCOPE: editing software, captions, music
```

**Status (2026-12-10): changed, done.** A script and shot list were written, then a silent Playwright recording for a voice-over was considered; the owner chose instead to give the demo **live on request** and not publish a video. Claude prepared a private live-demo kit (talk track, setup and commands, seeded accounts and assistant phrases, sample CSVs including one for the seeded workspace checked locally at 7 rows / 4 ready / 3 with problems, Q&A prep, troubleshooting), kept in a folder excluded through `.git/info/exclude`, so it is never committed. No README video link; no app or script changes.

### Task 6.4 — Case study
```
TASK: Write docs/case-study.md.

ACCEPTANCE CRITERIA:
- The disclosure text verbatim; benefits described as intended, never measured
- Problem and users; scope chosen and left out (Parking Lot as evidence)
- Architecture and key decisions with trade-offs (central org scoping, all-or-nothing import, assistant without workspace data and with confirmation, daily cost caps)
- Testing and evidence (unit/db/e2e counts, Gates C and D); known limits; what would come next; one line on AI-assisted development
- Linked from the README
OUT OF SCOPE: a portfolio website, blog posts
```

**Status (2026-12-10): done.** Section 10 was written in the owner's voice and accepted by the owner at Gate E. `docs/case-study.md`: disclosure verbatim; problem and users; approach (scope freeze, Parking Lot, gates, decision record, one line on building with Claude Code); scope in and out; solution with four screenshots; the request-path diagram; five decisions with trade-offs (central org scoping, thin entry points and one service layer, transactions and concurrency, the assistant's risk-led design, bounded abuse and cost on the public demo); evidence (327 Vitest tests in 36 files passing on 2026-12-10, 30 Playwright tests in 9 files listed, Gates C and D); results without claimed business outcomes; limits and next steps; "What I learned" drafted from real events for the owner to rewrite. Linked from the README (under the live demo and in Project docs); every relative link checked.

### Task 6.5 — Gate E review and sign-off
```
TASK: Final pass and Gate E sign-off.

ACCEPTANCE CRITERIA:
- README final order and content; every link and image checked on GitHub after merge
- Parking Lot reviewed; Milestone 6 review, session log and CLAUDE.md updated
OUT OF SCOPE: new features, the sidebar redesign
```

**Status (2026-12-10): done. Gate E passed** (signed off by the owner after PR #32 merged; links, images and diagrams rechecked on `main`). On github.com (public repo, `main` after PR #31): the README's 7 screenshots load at full size (1440 px, the mobile one 390 px); all 5 Mermaid diagrams render (README and case study request path, architecture overview and assistant sequence, data-model ER diagram); all 37 relative links in the README, case study, architecture and data-model docs resolve; the live demo and `/api/health` answer 200. README order unchanged (title, disclosure, live demo, case study link, screenshots, features, stack, how it works, setup, tests, deployment, docs): it already meets the exit condition. Parking Lot: every open row has a Gate E decision (all kept parked; none swapped in). The links are checked once more after this task's PR merges.

### Milestone 6 review (2026-12-10)

- [x] **Demonstrated the outcome end to end:** the README shows the live demo URL, screenshots, the request-path diagram and the case study link; the case study covers problem, scope, decisions with trade-offs, evidence and limits; everything renders on GitHub (Task 6.5).
- [x] **Every acceptance criterion honestly checked**, with two recorded changes: Task 6.3 has no recorded video (the owner demos live on request, from a private kit outside the repository), and case study section 10 was written in the owner's voice by Claude, then reviewed and accepted by the owner.
- [x] **New ideas moved to the Parking Lot:** none new in Milestone 6. All open rows reviewed and kept parked; the case study lists the top five as next steps.
- [x] **Proceed:** Gate E passed on 2026-12-10; AssetFlow is complete as a portfolio project. **Change of order (2026-12-10):** the next project is **DomainOps**, not LeadPilot: a separate repository (not a rework of AssetFlow), framed as a reconciliation engine (sync runs, discrepancies, an exception review queue) beside an Airtable-style inventory, with mock registrar APIs. It may copy AssetFlow's proven patterns (auth, org scoping, RLS, test database, CI) as a starting point, but shares no code with it. LeadPilot follows DomainOps. `docs/playbook.md` is the original multi-project plan and is left as written. Known limits carried forward in AssetFlow: F1 (`effect` advisory in Prisma CLI tooling), F4 (fix before any new migration), caps that one person can use up, and production smoke-test workspaces with no deletion.

---

# Milestone 7 — UI refresh

**Planned 2026-12-10, approved by the owner.** Added after Gate E because the app looked like a generic web form, not a tool people work in all day. It runs before DomainOps; the shell and table patterns built here become DomainOps' starting design.

**Outcome:** AssetFlow looks and works like a focused operations tool: the first screen answers "what needs attention?", and the README screenshots show it.

**Exit condition:** the sidebar shell, the attention-first dashboard and the refreshed asset list and detail page are live; every existing Vitest and Playwright test passes, plus new tests for the new reads; screenshots retaken and docs updated; production checked.

**Decisions (approved 2026-12-10):**
1. **The visual identity doesn't change.** Colors, fonts and tokens stay as in `docs/design.md`; the refresh is layout and information design. No new colors (ask first, as always).
2. **No new dependencies.** Icons are inline SVG line icons as `docs/design.md` section 6 specifies (`lucide-react` stays uninstalled); the mobile drawer uses Radix Dialog from the already installed `radix-ui`.
3. **No changes to permissions or business rules.** New dashboard reads go through the org-scoped repositories with cross-org tests; links the UI hides are still checked on the server.
4. **References are for patterns, not branding:** Linear (sidebar shell, dense lists, detail page with a properties panel), Vercel's dashboard (polish from spacing and type on a dark palette), Attio (record tables), Cloudflare and Vercel domain lists (compact rows, status dots).
5. **Working method as before:** one branch and PR per task, a plan before each multi-file task, the full Vitest and Playwright suites run before each PR.

**Time-box:** about 3–4 working sessions. If Task 7.3's detail page runs long, its two-column layout moves to the Parking Lot without blocking the screenshots.

**Out of scope:** a command bar (⌘K), light mode, new colors, a peek panel that opens an asset from the list, new data fields (e.g. renewal dates), permission or business-rule changes.

### Task 7.1 — App shell
```
TASK: Replace the top header with the sidebar shell from docs/design.md section 6.

ACCEPTANCE CRITERIA:
- From 1024px: a left sidebar (--sidebar, right hairline) with the workspace name and role at the top; icon navigation for Dashboard, Assets, Import (only when can(ctx, "asset:import")) and Assistant (only when the flag is on and can(ctx, "assistant:use")); the current page marked in teal/mint (aria-current="page"); the user and Sign out at the bottom
- Below 1024px: a menu button opens the navigation in a drawer (Radix Dialog): focus trapped, Escape closes it, focus returns to the opener, it closes on navigation
- Inline SVG icon set in src/components/icons.tsx (stroke currentColor, width 1.8, round caps and joins)
- The navigation keeps its "Main" accessible name and the skip link stays, so existing e2e specs pass unchanged; a new e2e test opens and closes the drawer at 375px
- No horizontal page scroll at 375, 768, 1366 and 1440
OUT OF SCOPE: collapsible desktop sidebar, workspace switcher, user menu
```

**Status (2026-12-10): done.** `src/app/(app)/layout.tsx` is now a sidebar shell: a 240px sticky sidebar from 1024px (wordmark, workspace name and role, the "Main" navigation with icons and `aria-current`, the user's name and email, a quiet Sign out); below 1024px a top bar whose menu button opens the same server-rendered sidebar body in a Radix Dialog drawer (`src/components/shell/mobile-nav.tsx`), which closes on Escape, on any link or Sign out, and returns focus to the button. Which items show is decided on the server (`navItemsFor` from `can()` and the flag); the client component only marks the current page (`isActive`, unit-tested). Icons in `src/components/icons.tsx`; the drawer slides in only without reduced motion (`globals.css`). Pages are unchanged (Task 7.4 fits them). Checked in the browser at 375, 768, 1366 and 1440: no horizontal scroll, no console errors. Lint and typecheck pass; `npm test` 331 passed (37 files); `npm run test:e2e` 32 passed, including the new `shell.spec.ts` (desktop current page; drawer open, Escape, focus return, navigate-and-close, no overflow at 375). One selector in `assets.spec.ts` was scoped to the page content, because the sidebar now also shows the signed-in user's email.

### Task 7.2 — Dashboard built around attention
```
TASK: Make the dashboard answer "what needs attention?" first.

ACCEPTANCE CRITERIA:
- Counts strip: total active assets and one tile per status, each linking to the asset list with that filter
- "Needs attention": active assets with status NEEDS_ATTENTION, most recently updated first, up to 8, each linking to its detail page, plus "View all" to the filtered list; a calm empty state when there are none
- "Unassigned": the count of active assets with no assignee, linking to the filtered list
- "Recent activity": the last 10 activity entries in the workspace (actor, action, asset link, time, "via the assistant" where it applies), formatted with the existing history rules
- Category breakdown kept in a more compact form
- New reads go through org-scoped repositories behind can(ctx, "asset:view"); database tests include a cross-organization check; archived assets never appear
OUT OF SCOPE: "pending too long" (no rule defines it), charts, date ranges, caching
```

**Status (2026-12-10): done.** `getDashboardOverview(ctx)` (`dashboard.service.ts`, behind `can(ctx, "asset:view")`) reads in parallel through the org-scoped repositories: the existing status/category counts, `assetRepo.listNeedsAttention(8)` and `countUnassigned()` (active assets only), `activityRepo.listRecent(10)` and the org's members. The feed is shaped by the pure `toRecentActivity` (`dashboard.ts`), which reuses `toHistoryEntries`, so actor names, "by CSV import", "via the assistant" and member-only name resolution match the asset history; edits list the changed field labels, not values. The page (`max-w-6xl`): a counts strip (Total plus a tile per status, each linking to the filtered list), then Needs attention (newest first, "View all N"), Unassigned (count, link to `assignee=unassigned`) and, on the right, Recent activity and the compact category breakdown (each category links to its filter). Existing test ids kept; the empty-workspace panel is unchanged. No migration: no index covers the org-wide activity order, which is fine at workspace sizes (an index would need a new migration, blocked by F4). Checked in the browser at 375, 768, 1366 and 1440 with the seed data: no horizontal scroll, no console errors. Lint and typecheck pass; `npm test` 337 passed (2 new unit tests for the feed, 4 new database tests: order and limit, unassigned count, archived and cross-org exclusion, member = admin); `npm run test:e2e` 33 passed (new dashboard test: attention list, unassigned count, recent activity, status tile → filtered list).

### Task 7.3 — Asset list and detail page
```
TASK: Make the list denser and the detail page read like a record.

ACCEPTANCE CRITERIA:
- List: a compact one-row filter bar (search and selects); it still works as a GET form without JavaScript, and with JavaScript a change applies immediately; Apply stays for the no-JS case
- List rows: category icon, assignee initials, status dot inside the pill, row hover --raised-2; the name stays the link
- Detail: two columns from 1024px: history as a timeline with an icon per action (created, edited, archived, restored) on the left; a properties panel (status, category, assignee, domain, created/updated) on the right; Edit / Archive / Restore in the page header; one column below 1024px
- URL state, sorting, paging and the Active / Archived switch behave as before; existing e2e specs pass (selectors updated only where a label really changed)
OUT OF SCOPE: peek panel, inline editing, bulk selection
```

**Status (2026-12-12): done.** List: the filter bar is one compact row from 1024px (search and three selects, labels for screen readers only, so the e2e selectors are unchanged); a select applies as soon as it changes, search on Enter, and Apply stays for the GET form. Rows show a category icon, assignee initials and an ellipsis for long names and domains (the denser row overflowed its container by 9px at 1440 before that); row hover was already `--raised-2`. `StatusPill` has a dot in its own color everywhere. Detail: two columns from 1024px (notes and the activity timeline with an icon per action on the left, a Properties panel on the right), one column below with Properties first; Edit / Archive / Restore stay in the header. URL state, sorting, paging and the Active / Archived switch are unchanged. **Finding (parked):** with JavaScript off the list never appears, because the page streams behind `<Suspense>`; the new e2e test therefore checks the GET form with a native `form.submit()`. Checked in the browser at 375, 768, 1366 and 1440 with the seed data: no horizontal page scroll, no console errors. Lint and typecheck pass; `npm test` 342 passed (38 files; 5 new unit tests for initials); `npm run test:e2e` 34 passed (new: a select applies without Apply, and the native GET submit filters the list); no existing selector changed.

### Task 7.4 — Remaining screens and responsive check
```
TASK: Fit every other screen into the new shell.

ACCEPTANCE CRITERIA:
- Import, Assistant, new/edit forms, and the empty, loading and error states sit correctly in the shell
- Every app screen checked at 375, 768, 1366 and 1440; no horizontal page scroll; design.md checklist (section 8) met
- Sign-in, sign-up and onboarding unchanged (no sidebar)
OUT OF SCOPE: redesigning the auth pages, new copy
```

**Status (2026-12-14): done.** Every (app) page now uses one page area (`max-w-6xl`, centered), so titles line up from screen to screen. The new and edit asset forms and the assistant keep their narrower `max-w-4xl` content, now aligned left inside that area (before, a narrower centered page put their titles about 128px right of the others at 1440). The asset not-found page had no page area (no padding, no skip-link target) and now has one; the (app) error boundary uses `ErrorState inShell`, aligned like a page title, while the auth and onboarding errors stay centered. In the import problem table, names wrap at phone width instead of squeezing the Problems column. Auth pages untouched. Checked in the browser at 375, 768, 1366 and 1440 (dashboard, list, detail, new, edit, not found, import with a previewed file, assistant with a proposal, and the error state forced briefly): no horizontal page scroll, no console errors; design.md section 8 met (no new colors, tokens only). Lint and typecheck pass; `npm test` 342 passed; `npm run test:e2e` 35 passed (new in `shell.spec.ts`: no sideways scroll at 375 on new, edit, import, assistant and not found, and titles line up with the dashboard's at 1440 within 10px, the shift a vertical scrollbar causes).

### Task 7.5 — Screenshots, docs and review
```
TASK: Show the refresh and close the milestone.

ACCEPTANCE CRITERIA:
- npm run screenshots rerun; README gallery and the case study's screenshots and facts updated; images checked on GitHub after merge
- Production smoke check after deploy (sign in, dashboard, list, detail, import page, assistant page; no console errors)
- Parking Lot: command bar added; docs/design.md updated with any new pattern (attention panel, initials, filter bar)
- Milestone 7 review, session log and CLAUDE.md updated
OUT OF SCOPE: new features
```

**Status (2026-12-14): done.** `npm run db:seed` then `npm run screenshots` against `dev-assistant-stub` (script unchanged): all 7 images retaken and checked (sidebar shell, attention-first dashboard, denser list, record-style detail, edit form in the page area, import preview, assistant proposal, phone dashboard). README: new images, the dashboard caption and feature line, and the detail caption. Case study: new images and captions, test figures (342 Vitest in 38 files, 35 Playwright in 10 files, 2026-12-14), one line on the Milestone 7 refresh in Results, next step 5 is now the command bar (the sidebar is done), and the assistant example now names the asset the screenshot shows. Parking Lot: the command bar and no-JavaScript rows reviewed, both kept parked. `docs/design.md`: sidebar order, the shared page area, counts strip, attention panel, filter bar, initials and category icons, timeline icons, and the status pill's dot.

### Milestone 7 review (2026-12-14)

- [x] **Demonstrated the outcome:** the first screen answers "what needs attention?" (Needs attention, Unassigned, recent activity, linked counts); the app has a sidebar shell, a denser list and a record-style detail page, and every other screen sits in the same page area. The README and case study show the new screens.
- [x] **Every acceptance criterion honestly checked** per task (7.1 to 7.4: browser checks at 375, 768, 1366 and 1440, full Vitest and Playwright suites before each PR). No permission or business-rule changes; no new dependencies or colors. The new dashboard reads have cross-organization database tests.
- [x] **New ideas moved to the Parking Lot:** "Show app pages without JavaScript" (found in Task 7.3). Command bar and no-JavaScript rows reviewed and kept parked.
- [x] **Production checked** on 2026-12-14 in a synthetic workspace (the owner signed in; Claude drove the rest): dashboard, asset list, import page (form and sample link), assistant page (on, no request sent), new asset form, asset not found (Task 7.4's page area, so the latest code was live), then one synthetic asset created ("Smoke check site", `smoke-check.example`) to check its detail page (saved banner, Properties panel, Created entry) and the dashboard at 1440 (Total 1, Unassigned 1, one recent activity). No console errors, no sideways scroll. The asset stays (no deletion feature). **README images checked on GitHub** after the #39 merge: all 7 served from `main` match the retaken files byte for byte (1440×900, phone 390×844); GitHub's raw CDN caches files for 5 minutes (`max-age=300`), so the README showed the old images for a few minutes after the merge.
- **Proceed:** Milestone 7 is closed (2026-12-14). The next project is DomainOps (its own repository). **Change of order (2026-12-14):** the next project is **LeadPilot**, back in the playbook's order, in its own repository (`C:\dev\leadpilot`, set up with the same process files: `CLAUDE.md`, playbook, Parking Lot, session log, milestone plan); DomainOps comes after LeadPilot. Known maintenance carried forward: F4 before any new migration, F1 recheck on the next Prisma 7.x patch.

---

# Templates

**Milestone plan (copy per milestone)**

| Field | Fill this in |
| --- | --- |
| Milestone | |
| Outcome | |
| Tasks (3–5) | |
| Acceptance criteria | |
| Risks / blockers | |
| Ideas parked | |

**Milestone review**
- [ ] Demonstrated the outcome end to end
- [ ] Every acceptance criterion honestly checked
- [ ] New ideas moved to the Parking Lot
- [ ] Proceed / fix gaps / explicit scope swap (written down)
