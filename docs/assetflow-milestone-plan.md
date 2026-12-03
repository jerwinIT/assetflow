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

# After Milestone 3 (outline only; plan in detail when you get there)

| Milestone | Focus | Exit condition |
| --- | --- | --- |
| 4 — AI assistant (Gate C) | Natural-language request → proposed structured action, validated, permission-checked, user-confirmed. Optional: reminders. | AI actions never run without schema validation, authorization, and confirmation; tests cover rejected outputs. |
| 5 — Deployment (Gate D) | Public demo, setup steps in the README that work for a stranger, no secrets exposed. | A stranger can follow the README and run it; the demo URL works. |
| 6 — Portfolio (Gate E) | README, screenshots, short demo, architecture/data model diagram, honest case study with the disclosure text. | Case study complete. Then, and only then, start LeadPilot. |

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
