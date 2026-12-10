# AssetFlow — Architecture (agreed in Task 1.1)

Source of truth for Tasks 1.2 and 1.3. The data model is in `docs/data-model.md`; decisions and their reasons are summarized in `CLAUDE.md` → Decisions. Library APIs (Next.js, Prisma, Better Auth) must be checked against the installed versions' official docs before use.

## System overview (Task 6.1)

```mermaid
flowchart TD
  B["Browser"]

  subgraph V["Vercel: one Next.js 16 app"]
    direction TB
    PX["proxy.ts<br/>session cookie present?<br/>(fast redirect only)"]
    subgraph E["Entry points (thin)"]
      RSC["Server Components<br/>pages: reads"]
      SA["Server Actions<br/>forms, import confirm,<br/>assistant"]
      RH["Route Handler<br/>POST /api/imports<br/>(CSV upload + preview)"]
    end
    CTX["requireOrgContext()<br/>session → membership<br/>→ userId, organizationId, role"]
    Z["zod parse<br/>(every input)"]
    CAN["can(ctx, action)<br/>ADMIN / MEMBER"]
    SVC["Services<br/>business rules, transactions,<br/>activity log"]
    REPO["Org-scoped repositories<br/>organizationId added to<br/>every query"]
    PR["Prisma 7<br/>+ pg adapter"]
    MC["ModelClient<br/>anthropic | stub"]
  end

  DB[("Supabase PostgreSQL<br/>Data API off, RLS on")]
  AN["Anthropic API<br/>Claude Haiku 5.5"]

  B --> PX --> E
  B -- "fetch (CSV file)" --> RH
  E --> CTX --> Z --> CAN --> SVC --> REPO --> PR --> DB
  SVC -- "assistant only" --> MC -- "request text only,<br/>no workspace data" --> AN

  GH["GitHub repository"]
  CI["GitHub Actions<br/>lint, typecheck, Vitest,<br/>Playwright"]
  GH -- "push / PR" --> CI
  GH -- "main only:<br/>prisma migrate deploy && next build" --> V
```

- **One app, one way through it:** every entry point gets an `OrgContext` from the session (never from the client), validates its input with zod and checks `can()`; services check `can()` again and own the rules; only repositories touch Prisma, and they add `organizationId` to every query. The Route Handler uses `getOrgContext()` (401 instead of a redirect) and also checks the request's `Origin`.
- **The proxy is not the authority.** It only redirects requests without a session cookie; every page, layout and action validates the session against the database.
- **The model sees only the user's request text.** Names are resolved to records inside the organization by the server, after the model answers (sequence below).

## Folder structure

```
assetflow/
├─ prisma/
│  ├─ schema.prisma
│  ├─ migrations/
│  ├─ seed-data.ts                 # synthetic data (Task 3.4): two fictional agencies
│  └─ seed.ts                      # writes it: `npm run db:seed` / `db:seed:test`
├─ src/
│  ├─ app/                         # routing and UI only, kept thin
│  │  ├─ (auth)/sign-in/  sign-up/
│  │  ├─ onboarding/               # "create your workspace"
│  │  ├─ (app)/                    # layout calls requireOrgContext()
│  │  │  ├─ dashboard/
│  │  │  ├─ assets/                # list; new/; [assetId]/ (detail + history); [assetId]/edit/
│  │  │  ├─ import/                # upload → preview → confirm
│  │  │  └─ assistant/             # request → proposal (old → new) → confirm / cancel (Milestone 4)
│  │  └─ api/
│  │     ├─ auth/[...all]/route.ts # Better Auth's handler (path confirmed, Task 1.3)
│  │     └─ imports/route.ts       # CSV upload + preview (the only app Route Handler)
│  ├─ components/
│  │  ├─ ui/                       # shadcn/ui
│  │  └─ assets/  dashboard/  import/  assistant/
│  ├─ actions/                     # Server Actions ("use server"), thin: asset.actions.ts, import.actions.ts, onboarding.actions.ts, assistant.actions.ts
│  ├─ lib/
│  │  └─ validation/               # zod schemas, client-safe (forms reuse them; the server always re-validates)
│  └─ server/                      # every module starts with `import "server-only"`
│     ├─ db/
│     │  ├─ client.ts              # Prisma client singleton: the only place it is created
│     │  └─ repositories/          # asset.repo.ts, activity.repo.ts, import.repo.ts, dashboard.repo.ts
│     ├─ ai/                       # ModelClient interface + anthropic and stub implementations (Milestone 4); the only place the API key is read
│     ├─ auth/                     # Better Auth config (auth.ts), getSessionUser() (session.ts)
│     ├─ context.ts                # requireOrgContext() → OrgContext (getOrgContext(): null instead of a redirect, for Route Handlers)
│     ├─ permissions.ts            # can(ctx, action)
│     ├─ errors.ts                 # NotFound / Forbidden / Validation → user-readable messages
│     └─ services/                 # asset.service.ts, import.service.ts, assistant.service.ts: business rules + transactions
├─ tests/
│  └─ e2e/                         # Playwright
└─ (unit tests next to the code as *.test.ts, Vitest)
```

## Code layers

Requests flow one way:

```
UI (src/app, src/components)
  → entry point: Server Action or Route Handler (thin)
    → service (src/server/services): business rules, transactions, activity writes
      → repository (src/server/db/repositories): org-scoped Prisma queries
```

- **Server Components (reads)** call services directly. They never import Prisma or repositories.
- **Server Actions (mutations from the UI):** asset create, edit, archive; CSV import confirm; onboarding (create workspace). They live in `src/actions/` rather than `src/server/` because client components import them; they call into `src/server/**` and never touch Prisma. (How `"use server"` files interact with `server-only` is to be verified in the installed Next.js docs.)
- **Route Handlers:** only where an HTTP endpoint is needed: the CSV upload/preview (`api/imports`) and Better Auth's own handler. Future webhooks would also go here. The AI assistant needs no HTTP endpoint, so it uses Server Actions (below).
- **AI assistant (Milestone 4, decisions in `CLAUDE.md` → AI assistant):** Server Actions `proposeAction(text)`, `confirmProposalAction(proposalId)` and `cancelProposalAction(proposalId)` → `assistant.service.ts`. Propose: flag check → `can(ctx, "assistant:use")` → zod parse of the text (1–500 chars) → daily caps (insert a `PENDING` proposal) → `ModelClient.propose()` (`src/server/ai/`) → strict zod parse of the model output → resolve asset/person names inside the org → `can()` for the proposed asset action → build `AssetInput` and parse it with `assetInputSchema` → store the proposal (nothing touches Asset or AssetActivity). Confirm: one `runInTransaction` that claims the proposal (conditional update), applies the stale-data rule and calls the asset service's transaction-taking core (e.g. `updateAssetInTx(ctx, tx, …, { proposalId })`); the public service functions wrap those same cores, so forms and assistant share validation and activity writes. The model only ever receives the fixed prompt, the schema and the user's text.
- **Assistant, propose → confirm (Task 6.1 diagram):**

  ```mermaid
  sequenceDiagram
    autonumber
    actor U as User
    participant UI as /assistant page
    participant SA as Server Actions
    participant S as Assistant services
    participant M as Anthropic (Haiku 5.5)
    participant DB as PostgreSQL

    U->>UI: types a request ("mark fernhillcafe.example as needs attention")
    UI->>SA: proposeAction(text)
    SA->>S: proposeAssistantAction(ctx, text)
    Note over S: flag on? can(assistant:use)?<br/>zod: 1–500 characters<br/>daily caps (per user, global)
    S->>DB: insert AssistantProposal (PENDING)
    S->>M: fixed prompt + output schema + request text<br/>(no ids, no workspace data)
    M-->>S: JSON: one action
    Note over S: strict zod parse of the output<br/>resolve asset and person inside the org<br/>can() for the asset action<br/>assetInputSchema + link checks
    S->>DB: PROPOSED with before / after<br/>(or BLOCKED / ERROR with a plain reason)
    S-->>UI: proposal card: field, current → proposed, expiry
    U->>UI: Confirm
    UI->>SA: confirmProposalAction(id) (only the id comes from the client)
    SA->>S: confirmAssistantProposal(ctx, id)
    Note over S: flag, can(assistant:use)<br/>proposal in this org, requester only<br/>can() for the action (role re-read)<br/>stored input re-parsed
    rect rgba(127, 127, 127, 0.15)
      Note over S,DB: one transaction
      S->>DB: claim: PROPOSED → CONFIRMED where not expired (once only)
      S->>DB: lock the asset row (SELECT … FOR UPDATE)
      Note over S: stale? (updatedAt, archived state)
      S->>DB: asset change + AssetActivity (proposalId)
    end
    S-->>UI: done, link to the asset
    Note over S,DB: any failure rolls back, the proposal becomes FAILED<br/>and the user asks again
  ```

  For create there is no asset to lock: the asset service's domain and assignee checks catch conflicts.
- **Every entry point** does, in order:
  1. `requireOrgContext()` (session + membership)
  2. zod parse of the input (understandable errors)
  3. `can(ctx, action)` permission check
  4. service call
  5. return `{ ok: true, data }` or `{ ok: false, error }`. No raw exceptions or stack traces reach the client.
- `process.env` and secrets are read only in `src/server/**`.

## Roles

| Action | ADMIN | MEMBER |
| --- | --- | --- |
| View assets, history, dashboard | ✓ | ✓ |
| Create and edit assets | ✓ | ✓ |
| Archive assets | ✓ | — |
| Restore (unarchive) assets | ✓ | — |
| CSV import (preview and confirm) | ✓ | — |
| Use the AI assistant (Milestone 4) | ✓ | ✓ |

The user who creates an organization becomes its ADMIN. `permissions.ts` is the single place these rules live; the UI may hide actions, but the server is the authority. Settled in Task 2.4: these two roles only, no custom roles. Each row maps to a `can()` action (`asset:view`, `asset:create` / `asset:edit`, `asset:archive`, `asset:restore`, `asset:import`, and `assistant:use` from Task 4.2). The assistant can only propose what the role could do by hand: the proposed asset action is checked with `can()` when proposing and again when confirming, and only the requester may confirm or cancel.

## Central organizationId scoping

**Mechanism:** a context object that can only come from the session, and repositories that cannot be used without it.

```ts
// src/server/context.ts
import "server-only";
export type OrgContext = { userId: string; organizationId: string; role: Role };

// Wrapped in React cache() so it runs once per request.
export const requireOrgContext = cache(async (): Promise<OrgContext> => {
  const session = await getSession();                 // Better Auth (API to verify in its docs)
  if (!session) redirect("/sign-in");
  const m = await db.membership.findFirst({ where: { userId: session.user.id } });
  if (!m) redirect("/onboarding");
  return { userId: m.userId, organizationId: m.organizationId, role: m.role };
});

// src/server/db/repositories/asset.repo.ts
import "server-only";
export function assetRepo(ctx: OrgContext) {
  const scope = { organizationId: ctx.organizationId };
  return {
    findById: (id: string) => db.asset.findFirst({ where: { id, ...scope } }),
    list: (q: AssetQuery) => db.asset.findMany({ where: { ...toWhere(q), ...scope } /* scope last: can't be overridden */ }),
    create: (data: AssetInput) => db.asset.create({ data: { ...data, ...scope, createdById: ctx.userId } }),
    update: (id: string, data: AssetPatch) => db.asset.update({ where: { id, ...scope }, data }),
  };
}
```

(Illustrative only. `update` with a non-unique `where` relies on Prisma's extended unique filters: confirm against the installed version.)

**Guardrails:**
1. **Only repositories touch Prisma.** ESLint `no-restricted-imports` blocks importing `@/server/db/client` outside `src/server/db/**` (ESLint already ships with Next.js; no new dependency).
2. **`organizationId` never comes from the client.** No zod input schema includes it; it only comes from `ctx`.
3. **Database backstop.** AssetActivity's composite FK `(assetId, organizationId)`; see `docs/data-model.md`.
4. **Service checks for links the database can't enforce:** the assignee must be a member of `ctx.organizationId`; the import job is loaded through the scoped repository.
5. **Tests.** Every repository has a test showing org B's context cannot read or modify org A's records (Task 1.3 acceptance criterion).

**Rejected for the MVP:**
- A Prisma client extension that injects `where` automatically: implicit, and misses nested writes and relation queries.
- Postgres RLS via per-request `set_config`: strongest, but needs a transaction per request and careful handling with Supabase's connection pooler.

Separately, the Supabase Data API protection in `CLAUDE.md` must be confirmed and applied before any table holds data (Task 1.2).

## Authentication

- Better Auth, email/password only. No social logins, no email verification for the MVP.
- Better Auth handles identity and sessions only. Authorization and isolation live in our Organization/Membership models, `context.ts`, and `permissions.ts`.
- Better Auth's organization plugin is not used unless a clear benefit is shown and recorded in `CLAUDE.md`.
- Its tables (session, account, verification) are generated with its CLI, not hand-written.
- **As built (Task 1.3):** forms post to Server Actions that call `auth.api.signUpEmail` / `signInEmail` / `signOut`; the `nextCookies()` plugin sets the cookie. `src/server/auth/session.ts` → `getSessionUser()` validates the session against the database once per request. `src/proxy.ts` only checks that a session cookie exists (fast redirect for `/dashboard`, `/assets`, `/import`, `/onboarding`); it never replaces the server-side check.
- **Cache Components:** `cacheComponents` is on, so every component that reads the session sits behind `<Suspense>`. The `(app)` layout has no top-level await: its header and each page call `requireOrgContext()` inside their own boundary.

## Onboarding flow

1. **Sign up** (`/sign-up`): Better Auth creates the User and a session. Nothing else is created here.
2. **Redirect:** any page under `(app)/` calls `requireOrgContext()`. No session → `/sign-in`. Session but no Membership → `/onboarding`.
3. **Create workspace** (`/onboarding`): the user enters an organization name. A Server Action validates it with zod and, in **one transaction**, creates the Organization and a Membership with role `ADMIN`.
4. **Land in the workspace:** redirect to `/dashboard`. From now on `requireOrgContext()` resolves the membership.
5. **Sign in** later: an existing member goes straight to their workspace.

MVP limits: one active organization per user (no switcher), no invitations. Multi-member organizations come from seed data (Task 3.4). Password reset, social logins, invitations, and role-management UI are out of scope for Task 1.3.
