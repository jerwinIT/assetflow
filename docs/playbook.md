# Personal Portfolio Project Execution Playbook

*A practical plan for building AssetFlow, LeadPilot, and FlowOps without scope creep*

**Your operating rule:** Finish a small, complete, demonstrable product before expanding it.

---

## 1. How to use this playbook

Keep this document open while you work. It is the project reference for deciding what belongs in the current build, what can wait, and how to verify that a feature is actually complete. Do not treat every idea as a requirement.

- Build one project at a time. Start with AssetFlow; do not actively develop LeadPilot or FlowOps until AssetFlow reaches its MVP release gate.
- Use the MVP scope in this document as the default commitment. New ideas go into the Parking Lot, not directly into the sprint.
- A feature is complete only when it works end-to-end, has been tested, handles errors, and is documented.
- Use synthetic data and fictional company names. Do not expose confidential information, internal processes, or customer data from an employer.
- Label each case study as an independently developed concept based on a hypothetical business scenario. Describe benefits as intended or expected, not as measured client results.

### The product-building loop

| Step | Question to answer | Output |
| --- | --- | --- |
| Understand | What business problem am I solving? | Problem statement and user workflow |
| Define | What is the smallest useful solution? | MVP scope and acceptance criteria |
| Design | How will the system work? | Data model, API contract, and UI flow |
| Build | What is the next smallest task? | Working vertical slice |
| Verify | How do I know it works? | Tests and demonstrated acceptance criteria |
| Release | Can someone use and understand it? | Deployed MVP and case study |

---

## 2. Portfolio roadmap and project order

The schedule below is a planning estimate, not a deadline promise. Adjust weekly hours realistically, but preserve the order and release gates.

| Period | Focus | Exit condition |
| --- | --- | --- |
| Month 1 | AssetFlow foundation and core asset workflows | A user can sign in, create/manage assets, search/filter, and view a dashboard. |
| Month 2 | AssetFlow automation, AI assistant, testing, deployment | AssetFlow MVP is deployed, documented, and demo-ready. |
| Month 3 | LeadPilot core CRM and lead pipeline | A lead can enter the system, be assigned, tracked, and moved through a pipeline. |
| Month 4 | LeadPilot automation, AI assistance, testing, deployment | LeadPilot MVP is deployed and demo-ready. |
| Month 5 | FlowOps workflow builder and execution engine | A user can create and run a simple workflow with visible execution history. |
| Month 6 | FlowOps reliability, AI workflow drafting, deployment, portfolio polish | FlowOps MVP is deployed and the three case studies are presented honestly. |

If you have less time, extend the schedule. Do not compensate by skipping testing or adding more features.

---

## 3. Shared technical baseline

| Layer | Default choice | Rule |
| --- | --- | --- |
| Frontend | Next.js, React, TypeScript, Tailwind, shadcn/ui | Build accessible, consistent screens; avoid custom UI complexity unless needed. |
| Backend | Node.js, Express, TypeScript | Keep business rules on the server; validate every incoming request. |
| Database | PostgreSQL + Prisma | Use migrations; model relationships deliberately; use transactions for multi-step writes. |
| Background jobs | Redis + BullMQ when needed | Use jobs for work that should not run inside a normal HTTP request. |
| AI | OpenAI API with structured outputs/tool calling | AI proposes structured actions; application code validates and authorizes them. |
| Quality | Vitest + Playwright | Test business rules and the most important user journeys. |
| Delivery | Docker + GitHub Actions + a hosting provider | Keep setup reproducible and deploy a working version early. |

Keep the architecture practical. Do not add microservices, Kubernetes, event sourcing, or complex abstractions unless a specific requirement justifies them.

> **Local override for AssetFlow:** the backend is Next.js server code (no separate Express service), and the database is a hosted Supabase PostgreSQL instance accessed through Prisma. See `CLAUDE.md` for the current decisions.

---

## 4. Project 1: AssetFlow

**Working scenario:** a hypothetical digital marketing agency needs a reliable way to track business assets such as domains, websites, ownership, status, assignments, and performance metrics.

### Problem statement

Asset information is scattered across spreadsheets and messages. Staff need a central place to see what assets exist, who is responsible, what state each asset is in, and which records need attention.

### MVP: build these features

- Authentication and a basic organization/workspace boundary.
- Asset CRUD: create, view, edit, archive; include name/domain, category, status, owner/assignee, and notes.
- Asset list with search, filtering, sorting, and pagination.
- Asset detail page with current information and activity history.
- Dashboard with a small set of counts, such as total assets and assets by status/category.
- CSV import with preview, validation errors, and explicit confirmation before saving.
- Audit/activity log for important changes.
- Basic role/permission checks so users cannot access another organization's records.

### After the core MVP is stable

- AI assistant that converts natural-language requests into a proposed structured action.
- Require user confirmation before edits, bulk changes, or other consequential actions.
- Scheduled reminders for stale records or upcoming renewals, if the data model supports them.
- Export reports and add historical metrics only if the core workflows are already reliable.

### Explicitly out of scope for the first release

- A full SEO analytics platform or a replacement for commercial SEO tools.
- Automatic scraping of arbitrary websites or integrations with many third-party APIs.
- Complex custom report builders, advanced forecasting, or a mobile application.
- Autonomous AI changes without validation, authorization, and user confirmation.

### MVP acceptance checklist

- [x] A new user can sign in and reach the correct workspace.
- [x] A user can create, edit, view, archive, search, and filter assets.
- [x] Invalid input is rejected with understandable messages.
- [x] CSV import previews rows and reports invalid rows before committing.
- [x] Users cannot read or modify records belonging to another organization.
- [x] Important changes appear in the activity log.
- [x] The dashboard values match the underlying records.
- [x] The main user journey is covered by automated tests and works in the deployed app. *(Automated: `journey.spec.ts` in CI. Deployed: manual smoke test on the production URL passed, 2026-12-06.)*

---

## 5. Project 2: LeadPilot

**Working scenario:** a hypothetical B2B service company receives inquiries from several channels and needs a consistent way to track, qualify, assign, and follow up with leads.

### Problem statement

Leads can be missed, duplicated, or followed up inconsistently when information is spread across inboxes, forms, and spreadsheets.

### MVP: build these features

- Lead CRUD with contact details, company, source, status, owner, and notes.
- Pipeline board or clear pipeline list with a small fixed set of stages.
- Lead detail page with activity timeline and follow-up tasks.
- Manual lead assignment and basic filtering/search.
- A website lead form or webhook endpoint that creates a lead.
- Duplicate detection using clear deterministic matching rules.
- Dashboard showing lead counts by stage/source and overdue follow-ups.
- Basic role/organization isolation and audit history.

### After the core MVP is stable

- Rule-based lead scoring with visible reasons for each score.
- AI-generated qualification summary based only on stored lead information.
- AI-assisted email drafts; a human reviews and sends them.
- Follow-up reminders and assignment notifications.
- One carefully scoped integration, such as email or a spreadsheet.

### Explicitly out of scope for the first release

- A complete enterprise CRM, marketing automation suite, or email campaign platform.
- Sending bulk or autonomous emails without user review.
- Predictive revenue claims or opaque AI lead scores.
- Multiple integrations before the lead lifecycle works end-to-end.

### MVP acceptance checklist

- [ ] A lead can be created manually and through the selected form/webhook.
- [ ] A lead can be assigned and moved through the defined pipeline.
- [ ] Duplicate detection flags likely duplicates without silently deleting records.
- [ ] Follow-up tasks can be created, completed, and shown when overdue.
- [ ] Dashboard counts match the underlying lead data.
- [ ] AI summaries and drafts cite or reflect available record fields and never invent missing details.
- [ ] No email is sent externally without an explicit human action.
- [ ] The deployed app demonstrates the full lead journey.

---

## 6. Project 3: FlowOps

**Working scenario:** a hypothetical growing small business wants to automate repeatable internal processes without manually coordinating every step.

### Problem statement

Routine work depends on people remembering each step, copying information between tools, and chasing approvals. The business needs visibility into what ran, what failed, and what needs human attention.

### MVP: build these features

- A simple workflow builder using a node/edge canvas.
- A deliberately small node set: manual/webhook trigger, action, condition, and notification.
- Save and edit workflow definitions with basic validation.
- Run a workflow manually and show each step's status and output.
- Execution history with timestamps, errors, and retry for safe failed steps.
- A simple sequential execution engine before adding complex branching or parallelism.
- A demo workflow that solves one clear business process end-to-end.

### After the core MVP is stable

- A small number of integrations with clear permissions and configuration.
- Human approval step for consequential actions.
- AI that drafts a workflow definition from a prompt; validate it before saving or publishing.
- Version workflows so an in-progress run uses the version it started with.
- Retries, timeouts, idempotency protections, and better monitoring.

### Explicitly out of scope for the first release

- A full n8n/Zapier replacement or a marketplace of hundreds of integrations.
- Arbitrary code execution from user-authored workflow nodes.
- Complex distributed execution, parallel branches, or advanced scheduling at the beginning.
- AI-generated workflows that execute without schema validation and user review.

### MVP acceptance checklist

- [ ] A user can create, save, edit, and validate a workflow.
- [ ] Invalid node configurations or connections are blocked with useful errors.
- [ ] A manual run executes the selected workflow in the correct order.
- [ ] Each step has a recorded status, start/end time, and useful error detail.
- [ ] A failed step can be retried safely where the action supports retry.
- [ ] A running workflow is not silently changed by later edits to the workflow definition.
- [ ] The demo workflow completes successfully in the deployed app.

---

## 7. Scope-control rules

These rules are mandatory for this portfolio build. They are designed to protect completion.

- Freeze the MVP list for the current project phase. You may fix defects and clarify requirements, but new capabilities are not automatically included.
- When a new idea appears, write it in the Parking Lot with the problem it solves. Do not start coding it immediately.
- Ask: Is this required for the stated MVP acceptance criteria? If no, defer it.
- Only consider adding an item at a planned review point (for example, at the end of a milestone), not in the middle of an implementation task.
- If an item is added, name what will be removed or delayed. Scope, time, and quality cannot all expand for free.
- Do not add a new library, service, integration, or architectural pattern just because it is interesting. Record the concrete need first.
- Do not polish a screen while a core user journey is broken.
- Do not start the next project until the current project passes its release gate.

### The 3-question feature gate

| Question | If YES | If NO |
| --- | --- | --- |
| Does the MVP require this for a core user journey? | Keep it in scope. | Park it. |
| Can I explain the business value in one sentence? | Continue evaluating. | Park it until the value is clear. |
| Can I implement and test it without delaying the release gate? | Consider it at a scope review. | Defer it. |

### Parking Lot template

See `docs/parking-lot.md`.

---

## 8. Definition of Ready and Definition of Done

### A task is Ready only when

- The user/business problem is stated.
- The expected behavior is described in plain language.
- The relevant screen, API, and data changes are understood.
- Acceptance criteria can be tested.
- Dependencies and permission implications are known.

### A task is Done only when

- The feature works end-to-end in the intended user flow.
- Inputs are validated on the server and errors are understandable.
- Authorization and organization-level data isolation are enforced where relevant.
- Loading, empty, success, and failure states are handled.
- Relevant unit/integration or end-to-end tests pass.
- No important console/server errors remain.
- The change is committed with a clear message and the documentation is updated.
- The deployed environment works if the task is part of a release.

---

## 9. AI-assisted development: anti-hallucination rules

AI coding tools can accelerate implementation, but their suggestions are not project requirements and are not proof that code works.

- Give the AI the current project brief, exact task, relevant files, and acceptance criteria. Ask it not to invent requirements.
- Ask for a short implementation plan before asking it to change multiple files.
- Require it to identify assumptions and ask questions when information is missing.
- Ask it to inspect the existing code and conventions before proposing a new architecture or dependency.
- Make small changes. Review the diff before accepting it.
- Never accept generated code without running the app, tests, and relevant manual checks.
- Verify API/library behavior against official documentation when uncertain; do not trust fabricated method names or configuration options.
- Do not paste secrets, private customer data, or employer-confidential information into AI tools.
- For AI features in your own apps, treat model output as untrusted input: validate schema, enforce permissions in application code, log actions, and require confirmation for sensitive operations.

### Reusable prompt for a coding assistant

```
You are helping me implement one task in an existing project. Follow the project brief and the task acceptance criteria below. Do not add features, change architecture, or introduce dependencies unless the task requires it. First inspect the relevant existing code. If a requirement is unclear, list the assumption or ask me before proceeding. Propose the smallest implementation plan, then make only the changes needed. Explain which files changed, why they changed, how to run the relevant tests, and any remaining risks. Do not claim tests passed unless you actually ran them.

PROJECT: [AssetFlow / LeadPilot / FlowOps]
CURRENT MILESTONE: [milestone]
TASK: [one task]
ACCEPTANCE CRITERIA:
- [criterion 1]
- [criterion 2]
OUT OF SCOPE:
- [related feature not to build]
```

---

## 10. Weekly execution routine

| When | Routine | Deliverable |
| --- | --- | --- |
| Start of week | Choose one milestone and 3–5 small tasks maximum. Confirm each task has acceptance criteria. | Weekly plan |
| Each work session | Write the next task, implement the smallest slice, run checks, record blockers. | Working increment |
| End of session | Commit working code; write what changed and the exact next step. | Session note |
| End of week | Demo the working product to yourself; review acceptance criteria; move new ideas to Parking Lot. | Weekly review |
| End of milestone | Decide whether to proceed, fix gaps, or explicitly swap scope. Update the plan before coding further. | Milestone decision |

> **Local override:** planning is milestone-based rather than calendar-based. See `docs/assetflow-milestone-plan.md`.

### Weekly plan template

| Field | Fill this in |
| --- | --- |
| Project / milestone | [Name and milestone] |
| One outcome for this week | [A demonstrable user outcome] |
| Tasks (3–5 maximum) | [Task list] |
| Acceptance criteria | [How I will verify the outcome] |
| Known risks / blockers | [What could stop progress] |
| Ideas parked this week | [New ideas not being built now] |

### End-of-session log template

See `docs/session-log.md`.

---

## 11. Release gates

| Gate | Required evidence |
| --- | --- |
| Gate A: Core workflow | The primary user journey works with realistic synthetic data. |
| Gate B: Reliability | Validation, permissions, errors, auditability, and tests are in place for core flows. |
| Gate C: AI/automation | AI or automation is bounded, testable, permission-aware, and has human confirmation where appropriate. |
| Gate D: Deployment | A public demo environment is available, setup instructions work, and secrets are not exposed. |
| Gate E: Portfolio | README, screenshots, short demo, architecture/data model, and honest case study are complete. |

You may release a useful MVP without every advanced feature. A smaller finished product is stronger evidence than a large unfinished codebase.

---

## 12. Portfolio honesty and presentation

Use this disclosure in each case study:

> This project is an independently developed concept based on a hypothetical business scenario. The workflows and requirements were designed to simulate realistic operational challenges. The application demonstrates my approach to business-process analysis, full-stack development, AI integration, and workflow automation.
