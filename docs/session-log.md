# Session Log

Add a new entry at the top at the end of every work session. Be honest: do not mark something complete if it is not.

---

## 2026-12-14 (Next project: LeadPilot)

| Field | Notes |
| --- | --- |
| Milestone / task | After Milestone 7: choose the next project |
| What I completed | Changed the next project from DomainOps to LeadPilot (playbook order); DomainOps comes after it. Set up the LeadPilot repository (`C:\dev\leadpilot`) with `CLAUDE.md`, playbook, Parking Lot, session log and milestone plan. Recorded the change in `CLAUDE.md` and the Milestone 7 review. |
| What I tested | Nothing: documents only. |
| What is still broken / uncertain | Nothing new in AssetFlow. Known maintenance: F4 before any new migration, F1 recheck on the next Prisma 7.x patch. |
| Ideas parked | None new |
| Next exact task | LeadPilot Task 1.1 (in the LeadPilot repository) |

---

## 2026-12-14 (Milestone 7 sign-off)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 7 close: production smoke check and GitHub images |
| What I completed | Production smoke check passed in a synthetic workspace (one synthetic asset created for the detail page); README images on GitHub match the retaken files. Milestone 7 review ticked and closed. |
| What I tested | Production: dashboard, list, detail, import, assistant, new asset, not found; no console errors, no sideways scroll. GitHub contents API sizes equal the local files. |
| What is still broken / uncertain | Nothing new. Known maintenance: F4 before any new migration, F1 recheck on the next Prisma 7.x patch. |
| Ideas parked | None new |
| Next exact task | DomainOps, in its own repository (plan first) |

---

## 2026-12-14 (Task 7.5)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 7, Task 7.5: screenshots, docs and review |
| What I completed | Reseeded dev and retook all 7 screenshots (script unchanged); README and case study images, captions and facts updated; Parking Lot rows reviewed (kept parked); new patterns in `docs/design.md`; Milestone 7 review written. |
| What I tested | Each screenshot checked by eye. No code changed, so no test run for this task (the suites ran for 7.4 on 2026-12-14: 342 and 35 passed). |
| What is still broken / uncertain | Not done yet: README images on GitHub and the production smoke check, both after merge and deploy. |
| Ideas parked | None new |
| Next exact task | Merge, then check the images on GitHub and run the production smoke check; then DomainOps |

---

## 2026-12-14 (Task 7.4)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 7, Task 7.4: remaining screens and responsive check |
| What I completed | One page area for every (app) screen: forms and the assistant align left inside it; asset not-found and the in-shell error state get the page area; import problem names wrap. No new copy, colors or dependencies. |
| What I tested | `npm run lint`, `npm run typecheck`; `npm test` 342 passed; `npm run test:e2e` 35 passed (new shell layout test). Browser check at 375, 768, 1366, 1440 with the seed data on `dev-assistant-stub`, including import preview, an assistant proposal (not confirmed) and a briefly forced error state. |
| What is still broken / uncertain | Pages that scroll vertically shift about 7px at desktop widths because of the scrollbar (not changed). |
| Ideas parked | None new |
| Next exact task | Task 7.5: screenshots, docs and review |

---

## 2026-12-10 (Task 7.2)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 7, Task 7.2: dashboard built around attention |
| What I completed | `getDashboardOverview` with new org-scoped reads (`listNeedsAttention`, `countUnassigned`, `listRecent`) and the pure `toRecentActivity`; dashboard rebuilt: counts strip with linked status tiles, Needs attention, Unassigned, Recent activity, compact categories. |
| What I tested | `npm run lint`, `npm run typecheck`; `npm test` 337 passed; `npm run test:e2e` 33 passed. Browser check at 375, 768, 1366, 1440 on the owner's running dev server (seed data): no horizontal scroll, no console errors. |
| What is still broken / uncertain | Recent activity has no covering index (fine at this size; a migration is blocked by F4). |
| Ideas parked | None new |
| Next exact task | Task 7.3: asset list and detail page (plan first) |

---

## 2026-12-10 (Task 7.1)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 7, Task 7.1: app shell |
| What I completed | Sidebar shell from 1024px and a Radix Dialog drawer below it; inline SVG icons; server-decided nav items with a client-side current-page mark; quiet sidebar Sign out. No new dependency. |
| What I tested | `npm run lint`, `npm run typecheck`; `npm test` 331 passed (37 files); `npm run test:e2e` 32 passed (new `shell.spec.ts`; one `assets.spec.ts` selector scoped to the page content after the first run failed on the sidebar's email). Browser check at 375, 768, 1366, 1440 on `dev-assistant-stub`: drawer open/Escape/focus return/close on navigation, no horizontal scroll, no console errors. |
| What is still broken / uncertain | Pages keep their old centered widths next to the sidebar until Task 7.4. |
| Ideas parked | None new |
| Next exact task | Task 7.2: dashboard built around attention (plan first) |

---

## 2026-12-10 (Milestone 7 plan)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 7 (UI refresh): plan only |
| What I completed | Reviewed why the UI reads as generic (document-style layout, dashboard that doesn't show what needs attention, equal visual weight, no icons or identity cues, heavy filter form). Planned Tasks 7.1–7.5 with reference apps for patterns; the sidebar shell moved into scope from the Parking Lot; command bar parked. |
| What I tested | Nothing: no code changed. Checked that `radix-ui` (Dialog) is installed and that `docs/design.md` already specifies the shell and inline SVG icons, so no new dependency is needed. |
| What is still broken / uncertain | PR #33 (Gate E sign-off) must merge before this plan's PR. |
| Ideas parked | Command bar (⌘K) |
| Next exact task | Task 7.1: app shell (plan first) |

---

## 2026-12-10 (Task 6.5)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 6, Task 6.5: Gate E review and sign-off |
| What I completed | GitHub rendering check of `main`; Parking Lot Gate E review (10 open rows, all kept parked); Task 6.5 status and Milestone 6 review; next project changed to DomainOps (separate repository), LeadPilot after it; CLAUDE.md decision line. Docs only. |
| What I tested | On github.com: 7 README screenshots load, 5 Mermaid diagrams render (README, case study, architecture ×2, data model), 37 relative links resolve (local script, checked against GitHub's pages). Live demo and `/api/health` return 200. No app code changed, so no test run. |
| What is still broken / uncertain | Nothing open. After PR #32 merged, `main` was rechecked on GitHub (screenshots, diagrams, section 10, 37 links) and the owner signed off: **Gate E passed**. |
| Ideas parked | None new |
| Next exact task | DomainOps (new repository): problem statement and one-page brief |

---

## 2026-12-10 (Task 6.4)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 6, Task 6.4: case study |
| What I completed | `docs/case-study.md` (about 2,000 words) and README links. Also, for the owner's own study, an engineering study guide kept in the private demo kit (not in the repository). |
| What I tested | `npx vitest run`: 327 passed (36 files); `npx playwright test --list`: 30 tests in 9 files (not run this session; no app code changed). Every relative link in the case study resolves; every file and function cited in the study guide exists. |
| What is still broken / uncertain | Section 10 ("What I learned") is a draft for the owner to rewrite in their own voice. GitHub rendering of the case study is checked in Task 6.5. |
| Ideas parked | None new |
| Next exact task | Task 6.5: Gate E review and sign-off (after the owner reviews the case study) |

---

## 2026-12-10 (Task 6.3)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 6, Task 6.3: short demo (changed) |
| What I completed | Wrote a demo script and shot list; discussed a silent Playwright recording for a voice-over; the owner chose to demo live on request instead of publishing a video. Built a private live-demo kit (talk track, setup and commands, seeded accounts, assistant phrases, sample CSVs, Q&A prep, troubleshooting) in a folder excluded via `.git/info/exclude`, so it is never committed. Recorded the change in the milestone plan (decision 2, Gate E exit condition, Task 6.3 status) and CLAUDE.md. |
| What I tested | The kit's CSV for the seeded workspace, previewed locally as the seeded admin: 7 rows, 4 ready, 3 with the intended reasons (domain taken, domain of an archived asset, assignee from another workspace). `git status` shows the kit as ignored. Production assistant phrases other than the one used in Task 5.5 are not yet tried against the real model (owner to rehearse). No app code changed. |
| What is still broken / uncertain | Nothing new. |
| Ideas parked | None new |
| Next exact task | Task 6.4: case study (`docs/case-study.md`), plan first |

---

## 2026-12-10 (Task 6.2)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 6, Task 6.2: screenshots |
| What I completed | `scripts/screenshots.ts` + `npm run screenshots` (no new dependency; refuses non-localhost; imports the seed admin and password from `prisma/seed-data.ts`; hides the Next.js dev indicator). 7 PNGs in `docs/screenshots/`. README Screenshots gallery and "Retake the screenshots" steps. |
| What I tested | `npm run db:seed` on dev, `dev-assistant-stub` on :3001, `npm run screenshots` → 7 files; looked at every image (the detail shot was cut off above the history, so it is now full page); `npm run lint` and `npm run typecheck` pass; no server errors in the dev log. No Vitest/Playwright run: no app code changed. |
| What is still broken / uncertain | The first run timed out while `next dev` compiled routes; the script now allows 120 s per step. The gallery's rendering on GitHub is checked in Task 6.5. The dev database keeps one previewed import and one unconfirmed proposal until the next seed. |
| Ideas parked | None new |
| Next exact task | Task 6.3: demo script and shot list for the owner's recording |

---

## 2026-12-10 (Milestone 6 plan, Task 6.1)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 6 (Gate E) plan; Task 6.1: architecture and data-model diagrams |
| What I completed | Milestone 6 plan approved and recorded in the milestone plan (5 tasks, 5 decisions). Mermaid diagrams: request path in `README.md` ("How it works"), system overview and assistant propose → confirm sequence in `docs/architecture.md`, ER diagram in `docs/data-model.md`. |
| What I tested | Every table, relation and field shown checked against `prisma/schema.prisma`; steps checked against `src/proxy.ts`, `src/app/api/imports/route.ts`, `assistant.service.ts` and `assistant-confirm.service.ts`. All four diagrams parsed and rendered with Mermaid 11 in a scratch page (one `;` fixed). No app code changed, so no lint/typecheck/test run. |
| What is still broken / uncertain | Rendering on GitHub itself not yet seen (Task 6.5). Noticed: `src/proxy.ts`'s matcher doesn't list `/assistant`, so that page has no fast cookie redirect; the page's own `requireOrgContext()` still redirects, so it isn't a security gap. Not changed (out of scope). |
| Ideas parked | None new |
| Next exact task | Task 6.2: screenshots (plan first) |

---

## 2026-12-09 (Task 5.5)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 5, Task 5.5: production smoke test and Gate D sign-off; Milestone 5 review |
| What I completed | Production smoke test on https://assetflow-alpha-inky.vercel.app as a new user (workspace "Automata"): health, sign-up → onboarding, sample CSV preview and import, search, edit, archive, restore, dashboard, one real assistant request confirmed, sign-out. The owner typed the sign-up credentials and picked the CSV file; I drove the rest in the browser pane. `.claude/launch.json` gained `dev-signup-closed` (`SIGN_UP_DAILY_CAP=0`, port 3003). Docs: `gate-d-review.md` section 11 and Gate D status, Tasks 5.3–5.5 statuses and the Milestone 5 review in the milestone plan, CLAUDE.md Task 5.5 entry. |
| What I tested | Production: `/api/health` 200 ok; `/api/auth/sign-up/email` 404; preview 12 checked / 9 ready / 3 with problems with the expected reasons; "Imported 9 assets"; search `lumen` 2 results; edit, archive and restore with banners and history; dashboard 8 while archived, then 9 (Active 5, Pending 1, Needs attention 1, Inactive 2; Domain 2, Website 4, Hosting 1, Social account 1, Other 1); assistant Status Active → Needs attention confirmed, history "via the assistant", dashboard Active 4 / Needs attention 2; signed out, `/dashboard` → `/sign-in`; no console errors. Sign-up cap: `auth.service.test.ts`, `sign-up-cap.test.ts`, `sign-up-cap.db.test.ts` (8 passed) and the cap message in the local sign-up form with `SIGN_UP_DAILY_CAP=0`. No lint/typecheck/full test run: no app code changed. |
| What is still broken / uncertain | The first file pick in the browser pane didn't attach (tooling, not the app). The smoke workspace and user stay in production (no deletion feature). Carried forward: F1 (`effect` advisory), F4 (`migrate dev`), caps that one person can use up. |
| Ideas parked | None new |
| Next exact task | Merge the Task 5.5 PR, then Milestone 6 (Gate E, portfolio): plan first |

---

## 2026-12-09 (Task 5.4)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 5, Task 5.4: README and stranger-setup test |
| What I completed | `README.md` (disclosure, demo URL, features, stack, local setup with two Supabase projects and the Data API off, env files, migrate, seed, sign-in, tests, deployment, docs links). Fixes found by the test: scripts and `.claude/launch.json` call `dotenv-cli` (F5); dev setup uses `npx prisma migrate deploy` (F4). Docs: `gate-d-review.md` section 10 and F4/F5, CLAUDE.md (Commands, env-file note, Task 5.4 entry), Parking Lot item for `migrate dev`. |
| What I tested | Fresh clone in a scratch folder on a second machine (Node 24.22.3 installed with winget; it had Node 22.14, which can't run the `.mts` scripts), following the README: `npm install`, `npx prisma migrate deploy`, `npm run db:migrate:test`, `npm run db:seed`, `npm run db:seed:test`, `npm run dev` + sign-in as Maya (dashboard, no console or server errors), `npm test` (327 passed), `npm run test:e2e` (30 passed). After the fixes the migrate/seed steps were re-run and pass. In the main checkout: `npm run lint`, `npm run typecheck`. |
| What is still broken / uncertain | `npm run db:migrate` (`prisma migrate dev`) fails in its shadow database on `prisma_migrations_rls` (F4); parked until a new migration is needed (fixing it changes an applied migration's checksum in all three databases). Creating the Supabase projects (README step 2) was not repeated; the existing env files were copied in. |
| Ideas parked | Make `prisma migrate dev` work again (F4) |
| Next exact task | Task 5.5: production smoke test and Gate D sign-off |

---

## 2026-12-09 (Task 5.3)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 5, Task 5.3: assistant on in production |
| What I completed | Owner: AssetFlow-only Claude Console workspace and key with a monthly spend limit; `ANTHROPIC_API_KEY` and `ASSISTANT_ENABLED=true` in Vercel Production only; redeploy. Code: two tests in `stub.test.ts` (stub refuses on Vercel even with production + `ASSISTANT_STUB_ALLOWED=true`; unset provider without key is `MODEL_NOT_CONFIGURED`). Docs: CLAUDE.md, `.env.example`, `model-client.ts` comment, `docs/gate-d-review.md` section 9. |
| What I tested | `npm run lint`, `npm run typecheck`, `npm test` (327 passed). Production: `/api/health` ok; one real request in a synthetic workspace proposed (Status Active → Needs attention), confirmed, history shows "via the assistant"; no console errors. No e2e run (no app change). |
| What is still broken / uncertain | The owner's screenshot of the Vercel variables showed `ASSISTANT_ENABLED` and the four Task 5.1 variables scoped to Production **and Preview**, which contradicted the Task 5.1 record. All six are now Production only and production is redeployed (health ok, session still valid, Assistant shown); `gate-d-review.md` sections 7 and 9 record the correction. |
| Ideas parked | None |
| Next exact task | Task 5.4: README and stranger-setup test |

---

## 2026-12-09 (Task 5.2)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 5, Task 5.2: demo data and sign-up protection |
| What I completed | Synthetic sample CSV in `public/samples/` (12 rows: 9 valid covering every category and status, 3 invalid: missing name, unknown category, repeated domain), linked from the Import page. Global daily sign-up cap (`sign-up-cap.ts`, default 50 per UTC day from `user.createdAt`, `SIGN_UP_DAILY_CAP` overrides it, 0 closes sign-up), checked in `signUpWithEmail` before Better Auth. `DemoNotice` on the landing page and in `AuthFrame` (sign-in, sign-up, onboarding). `startOfUtcDay` moved to `src/lib/utc-day.ts`; the assistant re-exports it. |
| What I tested | `npm run lint`, `npm run typecheck`, `npm test` (325 passed: new cap db test, env parsing, sign-up refused/allowed with Better Auth mocked, sample CSV preview 12/9/3 with exact reasons), `npm run test:e2e` (30 passed: demo notice on public pages, sample download → preview 12/9/3). The first e2e run failed only the new sample test (Playwright saves downloads without `.csv`; fixed). A targeted rerun had 3 import tests time out at "Create workspace" (hosted test DB slow); the full rerun passed. Checked the notice on the sign-up page in the dev server. |
| What is still broken / uncertain | The cap is global, so someone can use up a day's sign-ups (accepted; IP limits parked). Concurrent sign-ups can overshoot it slightly. Not yet checked on production (Task 5.5). |
| Ideas parked | None |
| Next exact task | Task 5.3: assistant on in production |

---

## 2026-12-08 (Task 5.1)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 5, Task 5.1: Gate D security review |
| What I completed | `docs/gate-d-review.md`. No secrets found in git history, the client bundle or the logs. `cn` verified. F1 (`effect` advisory in Prisma CLI tooling) accepted. F2 fixed: migration `prisma_migrations_rls` (dev had RLS off on `_prisma_migrations`; test already had it on through Supabase's `ensure_rls` trigger) and `tests/setup/rls.db.test.ts`. |
| What I tested | Migration applied to dev and test; `prisma migrate status` up to date on dev. `npm run lint`, `npm run typecheck`, `npm test` (316 passed). The RLS test passed before the migration because the test database already had RLS on that table, so it was never seen failing for F2. Production: `/api/health` 200, `/api/auth/sign-up/email` 404. No e2e run (no app change). |
| What is still broken / uncertain | Resolved after PR #24 merged: the owner confirmed every section 7 check (Data API off in all three projects, prod password, Vercel env scopes, GitHub secrets) and revoked the dev Anthropic key (F3). Production `/api/health` ok after the deploy. The revoked key's value was then cleared from `.env`. |
| Ideas parked | None |
| Next exact task | Task 5.2: demo data and sign-up cap |

---

## 2026-12-08 (Milestone 5 planning)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 5 (Gate D: deployment), planning only |
| What I completed | Milestone 5 plan in `docs/assetflow-milestone-plan.md` (Tasks 5.1 security review, 5.2 demo data and sign-up cap, 5.3 assistant on in production, 5.4 README and stranger-setup test, 5.5 production smoke test and sign-off). Decisions in `CLAUDE.md` → "Public demo". Parking Lot: demo sign-up protection swapped in (Task 5.2); IP throttle, fuller error logs and reminders kept parked. |
| What I tested | Nothing (docs only) |
| What is still broken / uncertain | No README yet. Production has no demo data. The `cn` npm package behind the shadcn helper needs verifying (Task 5.1). |
| Ideas parked | None |
| Next exact task | Task 5.1: Gate D security review |

---

## 2026-12-08 (Task 4.5)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 4, Task 4.5: E2E with a stubbed model and Gate C review |
| What I completed | `tests/e2e/assistant.spec.ts` (3 tests: cancel / confirm / replayed confirm refused; MEMBER archive refused; malformed output). `docs/gate-c-review.md`. Fixes: logging carries the proposal id and code (`logServerEvent`), confirm/cancel ids letters and digits only, provider schema nullable enum as `anyOf`, `logging.serverFunctions: false`. |
| What I tested | `npm test` (313 passed before the schema fix; after it `npx vitest run --project unit`: 178 passed incl. the new schema test), `npm run test:e2e` (28 passed, incl. the 3 new), `npm run lint`, `npm run typecheck`. **Manual run against the real provider on dev** (Haiku 5.5, owner's key in `.env`, never printed): the first request failed with `MODEL_ERROR`; a one-off diagnostic call showed a 400 "Enum value 'ACTIVE' does not match declared type ['string', 'null']"; after the fix 8 requests through `/assistant`: update (confirmed, history "via the assistant"), assign by first name (cancelled), create, archive, restore (left to expire), an inexact name (BLOCKED, not found), an off-topic request and an "ignore your instructions" request (both `none`). About 2,100 in / 40–75 out tokens, 1.5–2.5 s, about $0.00024 per request. Full table in `docs/gate-c-review.md`. |
| What is still broken / uncertain | The full Playwright suite ran before the schema fix and the logging config; neither affects the stub path. Dev data changed (Ridgeway Dental website is now Active). The owner should set `ASSISTANT_MODEL_PROVIDER=stub` in `.env` again and delete the dev key used for this run (part of it was shown in a screenshot). |
| Ideas parked | None |
| Next exact task | Gate C sign-off, then Milestone 5 (Gate D: deployment) |

---

## 2026-12-08 (Task 4.4)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 4, Task 4.4: limits, feature flag, failure states, AI action log |
| What I completed | Daily caps in `assistant.service.ts` (20 per user, 200 global, per UTC day, checked before the `PENDING` insert; env overrides for tests only). Capped requests logged as `ERROR` with `DAILY_LIMIT_USER` / `DAILY_LIMIT_GLOBAL` and excluded from the counts. Repo: `createRefused`, `countByUserSince`, unscoped count-only `assistantUsageRepo`. `anthropicModelClient` accepts a fake fetch for tests. `.env.example` documents the cap overrides. No migration. |
| What I tested | `npm test` (312 passed, incl. new: `anthropic.test.ts` with 10 cases for timeout, HTTP 500/529/429/401, network failure, refusal, truncated, empty, success, no key, all without provider text; db tests for user cap, global cap, refused rows not counted, UTC day boundary, flag/text checks before caps, env parsing, cancel with the flag off), `npm run lint`, `npm run typecheck`. No e2e run (no UI change; Playwright only gained two env values). No call to the real provider. |
| What is still broken / uncertain | The model-call timeout is 15 s per attempt with one retry (about 30 s worst case), as recorded in Task 4.1. The real provider is still untested (Task 4.5 manual run). |
| Ideas parked | None |
| Next exact task | Task 4.5: E2E with a stubbed model and Gate C review |

---

## 2026-12-07 (Task 4.3)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 4, Task 4.3: assistant screen, confirm and cancel |
| What I completed | Migration `asset_activity_proposal` (`AssetActivity.proposalId`, applied to dev and test). Asset service split into transaction cores (`*AssetInTx`) that the forms and the assistant share. `assistant-confirm.service.ts`: confirm (requester only, org-scoped, `can()` re-checked, stored input re-parsed, conditional claim, asset row lock + stale rule, FAILED on any rollback) and cancel; `confirmProposalAction` / `cancelProposalAction`. History says "via the assistant". `/assistant` screen (empty, loading, proposal with old → new, blocked/error, success, cancelled) and a nav link behind the flag and `can()`. Playwright web server runs the stub model. `dev-assistant-stub` launch config. |
| What I tested | `npm test` (295 passed, incl. 16 new db tests: update/create/archive/restore confirm, confirm twice, concurrent confirm, stale edit, archived since, domain taken since, role changed to MEMBER before archive, flag off, other org, other member, expired, cancel, BLOCKED), `npm run lint`, `npm run typecheck`, `npm run test:e2e` (25 passed; no assistant e2e yet). Manual check on dev with the stub: update proposal → confirm → history "edited this asset via the assistant"; malformed output shows the plain error; archive proposal → cancel. |
| What is still broken / uncertain | `sign-in-throttle.db.test.ts` failed in full runs ("Unable to start a transaction in the given time"); a warm-up query before its first transaction fixes it, but why only after the new test file is not fully explained. Assistant e2e is Task 4.5. |
| Ideas parked | None |
| Next exact task | Task 4.4: limits, feature flag, failure states, AI action log |

---

## 2026-12-07 (Task 4.2)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 4, Task 4.2: proposal pipeline (server) with rejected-output tests |
| What I completed | Migration `assistant_proposal` (table + 2 enums, RLS on; applied to dev and test). `@anthropic-ai/sdk` 1.17.0 pinned. `src/server/ai/`: strict action schema + provider JSON Schema + system prompt, `ModelClient` with Anthropic (Haiku 5.5, structured output, thinking off, effort low, 1024 tokens, 15 s, 1 retry, explicit key) and stub implementations, feature flag. `assistant:use` in `can()`. `assistant.service.ts` propose step with org-scoped resolution, `can()` for the proposed action, `assetInputSchema` + link checks; `proposeAction` Server Action. ESLint guardrail for the SDK. |
| What I tested | `npm test` (278 passed: unit + db, incl. 31 new db tests and new unit tests for the schema, resolver, request text and stub), `npm run lint`, `npm run typecheck`, `npm run db:seed:test`. No e2e run (no UI change; seed and cleanup only gained a delete). No call to the real provider. |
| What is still broken / uncertain | The provider schema (`{ proposal: anyOf }`) has not been sent to the real API yet: a "schema too complex" or format error would only show in the Task 4.5 manual run. `npm audit` reports 3 high findings in Prisma's `effect` dependency (pre-existing, not from the SDK). |
| Ideas parked | None |
| Next exact task | Task 4.3: assistant screen, confirm and cancel |

---

## 2026-12-06 (Milestone 3 close-out)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 3 review and close-out |
| What I completed | Production smoke test of the main journey (owner, on the live URL): passed, so all 8 items of the playbook §4 checklist are met. Parking Lot review: restore archived assets and e2e test-user cleanup swapped into scope; editable categories, client owner field and import preview expiry stay parked. **Restore:** ADMIN-only `restoreAsset()` with a `RESTORED` activity (migration `asset_activity_restored`), a Restore button on archived assets, and an Active / Archived switch on the asset list (`view=archived`). **E2E cleanup:** Playwright's globalSetup removes e2e users older than 1 hour and the workspaces only they belong to. Manual-import CSV fixtures committed. |
| What I tested | `npm run lint`, `npm run typecheck`: clean. `npm test`: 191 passed (new: restore service rules incl. member denial and cross-org, archived-view query and URLs, history label, permissions row, e2e cleanup against the test DB). The first full run had 1 failing test that did not repeat in two reruns, and its name wasn't captured, so it may be flaky. `npm run test:e2e`: 25 passed (new: admin archives → finds it under Archived → restores; member sees no Restore). Checked on the dev server: Archived view, Restore button, restored banner and history. |
| What is still broken / uncertain | Migration `asset_activity_restored` reaches production on the next Vercel deploy from `main`. One seeded dev asset ("Retired mail relay") was restored during the manual check; `npm run db:seed` resets it. The one unexplained failure in the first `npm test` run. |
| Ideas parked | None new |
| Next exact task | Merge the close-out PR, then Milestone 4 Task 4.1: AI assistant design (plan only) |

---

## 2026-12-06 (Task 3.5)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 3, Task 3.5: reliability review (Gate B) |
| What I completed | Reviewed the repo against the Definition of Done and playbook §4 (7 of 8 checklist items met; deployed journey not yet checked), then fixed the gaps. Closed Better Auth's HTTP endpoints (`/api/auth/*` → 404; they skipped our validation and any limit). Added a sign-in throttle (5 failures per email per 15 min, `SignInAttempt` table, migration `sign_in_attempt` with RLS), since Better Auth's limiter only covers its HTTP handler. Form field ids now come from `useId()` (the hidden earlier form Next keeps in the DOM shared ids with the visible one); e2e specs use a visible-only `field()` helper and the journey's full-load workaround is gone. Unexpected errors are `UNEXPECTED`, not `CONFLICT`. The upload route rejects a missing `Origin`. Decisions in CLAUDE.md; data model, Parking Lot (5 items) and playbook checklist updated. |
| What I tested | `npm run lint`, `npm run typecheck`: clean. `npm test`: 179 passed (new: throttle rules against the test DB, import-confirm unique-constraint race, invalid-credentials detection). `npm run test:e2e`: 25 passed (new: auth endpoints closed incl. a doubled-slash path, throttle after 5 wrong passwords, labels point at their own visible field after client-side navigation, no-Origin upload refused). Migration applied to dev and test databases. Dev database reseeded; dashboard, list, detail, edit, new and import screenshotted at 375/768/1366/1440 with a headless browser: no horizontal page scroll, nothing broken. |
| What is still broken / uncertain | Production: the `sign_in_attempt` migration applies on the next Vercel deploy; the main journey has not been run on the deployed app (manual smoke test). Import preview tables at 375 were not screenshotted (need an upload). The throttle can be used to lock a known email out for 15 minutes (parked). |
| Ideas parked | Throttle by IP too; fuller server logs; one-workspace DB rule; import preview expiry; sidebar app shell |
| Next exact task | Merge Task 3.5, run the production smoke test, tick the last checklist item, then the Milestone 3 review |

---

## 2026-12-06 (Task 3.4)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 3, Task 3.4: seed data and main-journey E2E test |
| What I completed | `prisma/seed-data.ts` + `prisma/seed.ts`: two fictional agencies (Brightline Media: 3 users, 14 assets; Harbor & Pine Marketing: 2 users, 6 assets) covering every category and status, unassigned and archived assets, history entries, and one domain shared across the two orgs. Re-runnable (resets only its own orgs and users), refuses production. `npm run db:seed` / `db:seed:test`. Playwright `globalSetup` seeds the test database; `journey.spec.ts` signs in as the seeded admin → create → search (plus a cross-org isolation check) → edit → dashboard +1 → archive → dashboard back to start → Created/Edited/Archived history. CI: new `e2e` job running the full suite after `check`. |
| What I tested | `npm run lint`, `npm run typecheck`: clean. `npm run db:seed:test` twice in a row: same result. `npm test`: 172 passed. `npm run test:e2e`: 22 passed (new: the main journey). The CI `e2e` job has not run yet (needs a push). The dev database was not seeded by me (`npm run db:seed`). |
| What is still broken / uncertain | Duplicate field ids: after client-side navigation, Next 16 keeps the earlier New asset form in the DOM (hidden), and its fields share ids (`field-status`, …) with the edit form, so a label can point at the hidden field. The journey loads the edit page directly to avoid it; the app itself is not fixed. Every e2e run (now also in CI) leaves sign-up users in the test database. A local e2e run at the same time as a CI e2e run would reseed under it. |
| Ideas parked | Clean up e2e sign-up users in the test database (see Parking Lot) |
| Next exact task | Review and merge Task 3.4 (check the CI e2e job), then Task 3.5: reliability review |

---

## 2026-12-06 (Task 3.3)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 3, Task 3.3: CSV import confirm and save |
| What I completed | "Import N assets" button on the preview → `confirmImportAction` → `confirmImport(ctx, jobId)`. Rows come from `ImportJob.preview` (re-parsed), never from the client. One transaction: bulk-create the assets, one CREATED activity each tagged with `importJobId`, job → CONFIRMED (conditional update, so once only and race-safe). All-or-nothing duplicate rule: domains (archived included) and assignees are re-checked; any stale row → nothing saved, job FAILED, stale rows listed. Migration `import_confirm` (`AssetActivity.importJobId`). Success panel (imported/skipped counts, link to Assets); history shows "by CSV import". Rule recorded in CLAUDE.md → Decisions. Fixed the same Suspense-timing locator flake in `assets.spec.ts` for the notes line. |
| What I tested | `npm run lint`, `npm run typecheck`: clean. `npm test`: 172 passed (unit: stored-row re-parsing incl. tampered JSON, stale-row detection, history flag; db: happy path with activities, confirm twice, two concurrent confirms save once, other org = not found, member = forbidden, no valid rows, domain taken after preview incl. archived, assignee removed, rollback when the activity write fails). `npm run test:e2e`: 21 passed (new: confirm success flow; a domain added in another tab stops the import and shows the stale row). |
| What is still broken / uncertain | Not checked by eye at the four design widths. The unique-constraint race path (domain taken during the transaction) is handled but not covered by a test. Previews never expire. Any admin of the org can confirm another admin's preview. |
| Ideas parked | None |
| Next exact task | Review and merge Task 3.3, then the next milestone task |

---

## 2026-12-06 (Task 3.1)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 3, Task 3.1: dashboard |
| What I completed | The dashboard shows the total, counts by status and counts by category for active assets, each row with a simple teal bar, and says that archived assets are not counted. One org-scoped `groupBy` in `assetRepo(ctx).countByStatusAndCategory()`; pure shaping in `src/server/services/dashboard.ts` (every status/category listed, zeros filled in, share for the bar); `getDashboardSummary(ctx)` checks `asset:view`. An empty workspace shows "No assets yet" with an "Add an asset" link instead of zero rows. Fixed a flaky locator in `assets.spec.ts`: since Task 2.3 the domain also appears in the history, so the check is now scoped to the details list. |
| What I tested | `npm run lint`, `npm run typecheck`: clean. `npm test`: 126 passed (unit: shaping, zeros, percentages; db: org A's counts match its seeded assets with 2 archived ones excluded, org B sees only its own, a MEMBER sees the same as an ADMIN, an empty org returns zeros). `npm run test:e2e`: 15 passed (new: a new workspace shows the empty state; after creating one Pending Hosting asset the dashboard shows total 1 and the right rows). |
| What is still broken / uncertain | Not checked by eye in a browser at the four design widths; the layout is a one-column stack that becomes two columns from `md`. Counts are read on every page load (no caching), fine at MVP scale. |
| Ideas parked | None (linking each row to the filtered asset list was offered and not taken) |
| Next exact task | Task 3.2: CSV import preview (plan first) |

---

## 2026-12-06 (Task 2.4)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 2, Task 2.4: roles and permission checks |
| What I completed | Final role set recorded in CLAUDE.md (Roles decision) and `docs/architecture.md` before coding: `ADMIN` and `MEMBER` only; both view, create and edit; only ADMIN archives and imports. `permissions.ts` gained `asset:import` (ADMIN only) for Tasks 3.2/3.3. Services already called `can()` before every read and write (Task 2.1); the UI hides Archive for members via the same `can()`. E2E can now create a member of an existing workspace through `tests/e2e/db.ts` (inserts a Membership row with `pg`, pinned as a devDependency at the version Prisma's adapter already used); `helpers.ts` split out `signUp()`. |
| What I tested | `npm run lint`, `npm run typecheck`: clean. `npm test`: 119 passed (unit: every action × role, allowed and denied, plus an unknown role; db: with `can()` mocked, each of create/edit/archive is refused with FORBIDDEN and writes no asset or activity, view returns nothing, and each works when permitted; a real MEMBER's archive is refused and writes no ARCHIVED entry). `npm run test:e2e`: 14 passed (new: admin sees Archive; a member of the same workspace sees role "Member", can edit and create, history shows them as actor, and is never offered Archive). |
| What is still broken / uncertain | The member's archive error message ("Only admins can archive assets.") is not reachable in the UI because the button is hidden; it is covered at the service level only. Import permission is defined but nothing calls it until Task 3.2. The dashboard placeholder card text is unchanged (Task 3.1). |
| Ideas parked | None |
| Next exact task | Task 3.1: dashboard (plan first) |

---

## 2026-12-05 (Task 2.3)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 2, Task 2.3: activity history on the asset detail page |
| What I completed | The detail page has an "Activity" section (own `<Suspense>` + skeleton, so details render first) listing the asset's history oldest first: timestamp, actor, and what changed. Created shows the initial values set; Edited shows old → new for changed fields only; Archived has no details. `activityRepo.listForAsset` now includes the actor's name; `getAssetHistory(ctx, assetId)` in the asset service formats entries via the pure `asset-history.ts` (field labels, status/category labels, assignee ids → names of the current org's members only, else "Former member"; malformed `changes` JSON shows the entry without details). Empty state: "No activity recorded yet." Component: `src/components/assets/asset-history.tsx`. No schema change. |
| What I tested | `npm run lint`, `npm run typecheck`: clean. `npm test`: 105 passed (new unit tests for history formatting; new db tests: create → edit → archive gives 3 entries in order with actor names and old/new values, a no-op edit adds none, another org gets an empty history). `npm run test:e2e`: 13 passed (asset journey now checks the history after create, edit and archive). Manual: created and edited a fictional asset in the dev app; history renders as designed, no console errors. |
| What is still broken / uncertain | No pagination of the history (fine at MVP scale). Long notes values are clamped to 3 lines in an entry, not expandable. Timestamps are UTC like the rest of the app. |
| Ideas parked | None |
| Next exact task | Task 2.4: roles and permission checks (plan first) |

---

## 2026-12-05 (Task 2.2)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 2, Task 2.2: asset list with search, filter, sort, pagination |
| What I completed | `/assets` now has search (name, and domain normalized like stored domains), filters (status, category, assignee incl. Unassigned), sort by name or last updated (both directions, column header links), and server-side pagination (25 per page, `id` tie-breaker). The whole view lives in the URL (`q`, `status`, `category`, `assignee`, `sort`, `dir`, `page`; defaults omitted) and is parsed leniently by `src/lib/validation/asset-list.ts`. Query builders in `src/server/db/repositories/asset-query.ts`; `assetRepo.list(query)` returns `{ items, total }`; `listAssets(ctx, query)` replaces `listActiveAssets`. States: no assets yet, no matches (Clear filters), page past the end, load error (existing boundary). Fixed a real bug the DB test caught: Prisma `contains` does not escape `%`/`_`, so search text is escaped. |
| What I tested | `npm run lint`, `npm run typecheck`: clean. `npm test`: 96 passed (unit: URL parsing/links, where/orderBy/paging builders; db: search, filters, both sorts, stable paging across ties, archived hidden, org isolation of rows, totals and assignee filter). `npm run test:e2e`: 13 passed, twice in a row (new list journey: sort, search, filter, URL reload, no results, clear; malformed shared link). Manual: the owner checked the asset list in the browser; no issues found. |
| What is still broken / uncertain | E2E was flaky at the default worker count (6 here): parallel sign-ups against the hosted test DB timed out, so Playwright now runs 2 workers and the two long journeys use `test.slow()`. Search is an unindexed ILIKE scan (fine at MVP scale). Count and page are separate reads, so under concurrent writes the total can be briefly off by one. |
| Ideas parked | None |
| Next exact task | Task 2.3: activity history on the detail page (plan first) |

---

## 2026-12-04 (Task 2.1 follow-up: form polish)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 2, Task 2.1 follow-up: asset form UI polish |
| What I completed | Replaced the native selects with shadcn `Select` (restyled to tokens, inline SVG icons, no new dependency). Asset form regrouped into titled sections with hairline rules and a footer action row; wider page; Domain placeholder in the sans font; assignee options show the name only. Fixed a real bug the E2E caught: after a failed submit React's automatic form reset made Radix Select drop the chosen value, so the form now submits via `onSubmit` + `startTransition`. |
| What I tested | `npm run lint`, `npm run typecheck`: clean. `npm test`: 58 passed. `npm run test:e2e`: 11 passed (asset tests now drive the Radix listbox and assert category/assignee were saved and kept after a failed submit). Manual: desktop layout, open dropdown, validation errors, 375px width (no horizontal scroll), no console errors. |
| What is still broken / uncertain | Selects now need JavaScript (the rest of the form still posts without it). Two members with the same name would look alike in the assignee menu. The app shell sidebar from docs/design.md is still missing. |
| Ideas parked | None |
| Next exact task | Task 2.2: asset list with search, filter, sort, pagination (plan first) |

---

## 2026-12-04 (Task 2.1)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 2, Task 2.1: asset CRUD with audit entries |
| What I completed | Migration `asset_activity` (AssetActivity with composite FK to Asset, RLS on; `importJobId` deferred to ImportJob). `runInTransaction()` + repositories that accept a transaction client; `activityRepo`, `orgMembersRepo`, `assetRepo.findByDomain/findDetailById/archive`. `permissions.ts` (`can()`; only ADMIN archives). `asset.service.ts`: create/update/archive each write their activity in the same transaction; assignee must be an org member; domain unique per org incl. archived (clear message, P2002 as race guard); archived assets read-only; no-op edits write nothing. Client-safe zod schema + `normalizeDomain()`. Server Actions in `src/actions/asset.actions.ts`. Pages `/assets` (minimal active list), `/assets/new`, `/assets/[assetId]` (detail, success banner, archived notice), `/assets/[assetId]/edit`, not-found. shadcn `textarea` + `alert-dialog` (restyled to tokens); native select field. Header nav links. |
| What I tested | `npm run lint`, `npm run typecheck`: clean. `npm test`: 58 passed (11 files), incl. new unit tests (domain normalization, schema messages, change diff, permissions) and db tests (activity per create/edit/archive, cross-org view/edit/archive refused, cross-org assignee refused, MEMBER can't archive, archived hidden from list and read-only, duplicate/archived-duplicate domain messages, rollback when the activity write fails, activity composite FK rejects cross-org). `npm run test:e2e`: 11 passed (new: full create → edit → archive journey, validation messages, duplicate domain, not-found, signed-out redirect). Manual check on `npm run dev`: empty state, field errors, create, detail, archive dialog, 375px width (table scrolls in its container, no page scroll), no console errors. |
| What is still broken / uncertain | The dev Supabase project was briefly unreachable (P1001) at the start, then came back; the migration was applied to test first, then dev. Prod gets it on the next `main` deploy (`migrate deploy`). Role-based UI hiding beyond the Archive button and full permission tests are Task 2.4. The `/assets` list is a placeholder for Task 2.2. |
| Ideas parked | None |
| Next exact task | Task 2.2: asset list with search, filter, sort, pagination (plan first) |

---

## 2026-12-04 (Task 1.4)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 1, Task 1.4 (optional): early deploy |
| What I completed | Hosting decided: Vercel, production deploys from `main` only, separate Supabase project `assetflow-prod`. `vercel.json` (deploy only `main`, `prisma migrate deploy && next build`, region `iad1`). Public `GET /api/health` (200 ok / 503 error, no details) reusing the existing `getDatabaseStatus()` (`src/server/services/health.service.ts`), plus a db test for `checkDatabaseConnection()`. |
| What I tested | Locally: lint, typecheck, `npm test` (20 passed), `npm run build`. Deployed to https://assetflow-alpha-inky.vercel.app: the Vercel build applied both migrations to `assetflow-prod`; `/api/health` 200 ok (`no-store`); signed-out `/dashboard` redirects to `/sign-in`; `/api/auth/get-session` 200; no console errors. Owner ran sign-up → onboarding → dashboard → sign-out → sign-in on the live site: works. |
| Lessons from the deploy | (1) The first build failed with Prisma P1001 ("can't reach database"): the prod password contained `@` and `*`, which break a connection URL unless URL-encoded. Use letters and numbers only in Supabase DB passwords. (2) `BETTER_AUTH_URL` must be the project's actual assigned domain (`assetflow-alpha-inky.vercel.app`), not a guessed `assetflow.vercel.app`. (3) The local terminal is Git Bash: set a one-off env var as `VAR='…' command`, not PowerShell's `$env:VAR = …`, or the command silently falls back to `.env` (dev). (4) The prod password was shown in a screenshot, so it was reset and both Vercel URLs updated. |
| What is still broken / uncertain | Vercel picks the Node version from `engines` (`>=24` → latest, currently 26.x) while CI uses 24. Public sign-up is open on the demo URL (parked item). Migrations run in the Vercel build, so a build that fails after migrating leaves the DB ahead of the code. |
| Ideas parked | None |
| Next exact task | Milestone 2 (asset CRUD) |

---

## 2026-12-04 (Task 1.3)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 1, Task 1.3: auth and organization boundary |
| What I completed | Better Auth 1.7.29 (email/password) with Prisma; migration `auth_membership_asset` (Better Auth tables, Membership, Asset; RLS on every new table). `requireOrgContext()` / `requireUser()`, org-scoped repositories (`assetRepo`, `organizationRepo`), onboarding service (org + ADMIN membership in one transaction). Server Actions for sign-up/in/out and create-workspace with zod validation and plain error messages. Pages: `/sign-in`, `/sign-up`, `/onboarding`, `/dashboard` (placeholder), each with pending, error and loading (Suspense skeleton) states plus `error.tsx` boundaries. `src/proxy.ts` cookie pre-check. Asset table + repository moved forward from Milestone 2 (approved Option A) for the cross-org test. `.gitattributes` keeps migration SQL as LF. |
| What I tested | `npm run lint`, `npm run typecheck`, `npm test` (19 passed: unit + `db` project against the test DB, incl. cross-org read/list/update/forged-organizationId tests). Mutation check: removing the org filter from `findById`/`update` made 2 isolation tests fail. `npm run test:e2e` (7 passed: redirect when signed out, sign-up → onboarding → dashboard → sign-out → sign-in, validation errors, duplicate email, wrong password, two users in two workspaces, smoke). Manual run in the browser on `npm run dev`. |
| What is still broken / uncertain | Dev DB was reset (empty, approved) because the recorded checksum of `init` matched no committed version of the file. CI not yet run with the new `prisma migrate deploy` step. E2E users accumulate in the test DB (`e2e-…@assetflow.test`); Vitest cleans up its own rows. Sign-up reveals whether an email is registered (accepted for the MVP). Better Auth's rate limit is in-memory and production-only. `npm audit` reports 3 high findings in `effect` via the Prisma CLI (dev tooling, pre-existing; fix would downgrade Prisma). Onboarding's "one org per user" check is not race-proof against two simultaneous submits. |
| Ideas parked | None |
| Next exact task | Review and merge Task 1.3, confirm CI passes, then Task 1.4 (optional early deploy) or Milestone 2 |

---

## 2026-12-03 (Task 1.2)

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 1, Task 1.2: scaffold, database, CI |
| What I completed | Next.js 16.5 app (TS, Tailwind, ESLint, App Router, `src/`), placeholder home page with a DB status line (page → health service → `src/server/db`). Prisma 7.10.1 with `prisma.config.ts` (DIRECT_URL for CLI) and `@prisma/adapter-pg` (DATABASE_URL at runtime); first migration `init` (enums + Organization, RLS enabled). Test DB = separate Supabase project, guarded by `tests/setup/test-env.ts`. Vitest + Playwright with one trivial test each. GitHub Actions: lint, typecheck, unit tests. ESLint guardrail on Prisma imports. `.gitignore` before any env file; `.env.example` names only. |
| What I tested | `npm run lint`, `npm run typecheck`, `npm test` (1 passed), `npm run build` (succeeds without DB credentials), ESLint guardrail blocks `@/server/db/client` outside `src/server/db`, test-env guard fails clearly when `.env.test.local` is missing and when it points at the dev database (caught a real copy-paste mistake). `npm run db:migrate:test` applied `init` to the test project. `npm run test:e2e` passed (1 test: heading visible and "Database: connected" against the test DB on :3100). `npm run db:migrate` applied `20261203000000_init` to the dev database (session pooler). `npm run dev` home page shows "Database: connected" (pooled URL via adapter-pg). Disabled Next's auto-generated AGENTS.md (`agentRules: false`, `experimental.agentUpgrade: false`). |
| What is still broken / uncertain | CI not yet run on GitHub (needs secrets `TEST_DATABASE_URL`, `TEST_DIRECT_URL` and a push). Supabase's pooler briefly refused connections from this machine after several failed test-project logins; it cleared on its own. Windows PowerShell blocks `npm.ps1` here: use `npm.cmd` or set the CurrentUser execution policy. |
| Ideas parked | None |
| Next exact task | Finish Task 1.2 verification (migrations, E2E, CI run), then Task 1.3: auth and organization boundary |

---

## 2026-12-03

| Field | Notes |
| --- | --- |
| Milestone / task | Milestone 1, Task 1.1: architecture and data model (planning only) |
| What I completed | Reviewed the architecture/data model proposal and recorded decisions in CLAUDE.md: Server Actions for mutations with a Route Handler only for CSV upload, layering, central org scoping via `OrgContext` + repositories, Better Auth (email/password), onboarding, roles, assignee, enums, domain uniqueness/normalization. Parked 4 ideas. |
| What I tested | Nothing: no code written or installed in this task. |
| What is still broken / uncertain | Test database approach and hosting provider are still TBD. Better Auth setup and the Prisma connection config (pooled/direct URLs) must be verified against current docs for the installed versions. Supabase Data API protection must be confirmed before any table holds data. |
| Ideas parked | Per-org editable categories; separate client/account owner; restore archived asset; demo sign-up spam protection (Gate D) |
| Next exact task | Task 1.2: scaffold, database, CI (plan first; create the dev Supabase project yourself beforehand) |

---

## YYYY-MM-DD

| Field | Notes |
| --- | --- |
| Milestone / task | [e.g. Milestone 1, Task 1.1] |
| What I completed | [Specific code or behavior] |
| What I tested | [Commands and manual checks] |
| What is still broken / uncertain | [Be honest; do not mark complete] |
| Ideas parked | [Moved to docs/parking-lot.md] |
| Next exact task | [One next action] |

---
