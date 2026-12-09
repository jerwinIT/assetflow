# Parking Lot

New ideas go here, not into the current task. Review only at a planned review point (end of a milestone).

**Before adding anything to scope, ask the 3-question gate:**
1. Does the MVP require this for a core user journey? (No → park it)
2. Can I explain the business value in one sentence? (No → park it)
3. Can I implement and test it without delaying the release gate? (No → defer it)

If an item is swapped into scope, write down what is removed or delayed.

| Date | Idea | Problem it solves | Why it is not MVP | Review decision |
| --- | --- | --- | --- | --- |
| YYYY-MM-DD | [Feature idea] | [Business/user problem] | [Reason to defer] | Park / Reject / Swap into scope |
| 2026-12-03 | Per-organization editable asset categories | Agencies may classify assets differently from the fixed list | MVP uses a fixed enum with an `OTHER` value; editable categories need a management UI and changes to CSV validation | Park (review at end of Milestone 3). 2026-12-06 review: keep parked |
| 2026-12-03 | Separate client/account owner field on assets | Track which client an asset belongs to, separately from the staff member responsible for it | MVP has one nullable assignee (the responsible person); a client entity is a new concept | Park (review at end of Milestone 3). 2026-12-06 review: keep parked |
| 2026-12-03 | Restore (unarchive) archived asset | An asset archived by mistake, or a domain conflict with an archived asset, can't be resolved in the app | MVP archive is one-way; restore adds a new action, permission, and activity type | Park (review at end of Milestone 3). 2026-12-06 review: **swap into scope** as a Milestone 3 close-out task (no Milestone 4 work is delayed) |
| 2026-12-03 | Protect the public demo sign-up from spam | An open sign-up on the public demo can be abused by bots or junk accounts | Only matters once a public demo exists (Gate D); not needed for local MVP flows | Park (review when planning Milestone 5 / Gate D). Note 2026-12-04: Task 1.4 put a public Vercel URL up early; still parked, only the skeleton is exposed. 2026-12-08 Milestone 5 plan: **swap into scope** as Task 5.2 (global daily sign-up cap + demo notice; no CAPTCHA); nothing else delayed |
| 2026-12-06 | Clean up e2e sign-up users in the test database | Every Playwright run (now also in CI) leaves synthetic users and workspaces behind, so the test database keeps growing | Tests pass regardless; cleanup needs a tagged teardown and care not to race a parallel run | Park (review at end of Milestone 3). 2026-12-06 review: **swap into scope** as a Milestone 3 close-out task (no Milestone 4 work is delayed) |
| 2026-12-06 | Sign-in throttle by IP as well as email | The email-only limit lets someone lock a known email out for 15 minutes by guessing wrong on purpose | Needs trusted client-IP handling behind Vercel's proxy; the email limit already bounds password guessing for the MVP | Park (review at Gate D). 2026-12-08 Milestone 5 plan: keep parked |
| 2026-12-06 | Fuller server error logs (message, request id) | Production logs show only the error name and code, which may not be enough to debug | Prisma and auth error messages can contain query values or emails; needs a redaction rule first | Park (review at Gate D). 2026-12-08 Milestone 5 plan: keep parked |
| 2026-12-06 | Enforce one workspace per user in the database | `findMembershipForUser` silently picks the oldest membership if a user ever has two | No code path creates a second membership (no invitations in the MVP) | Park (review with invitations) |
| 2026-12-06 | Expire import previews; limit confirm to the admin who previewed | Old previews stay confirmable forever, by any admin of the org | Confirm re-checks every row, so a stale preview cannot save bad data | Park (review at end of Milestone 3). 2026-12-06 review: keep parked |
| 2026-12-06 | App shell as in docs/design.md (left sidebar, drawer below 1024px) | The design doc describes a sidebar; the app has a top header that wraps on narrow screens | The header works at all four design widths with no horizontal scroll; a sidebar is layout work, not reliability | Park (review at Gate E polish) |
| 2026-12-07 | Scheduled reminders for stale records or upcoming renewals | Staff miss renewals and assets that have needed attention for a long time | The data model has no renewal date, and a scheduled job needs the owner's approval; not required for Gate C | Park (review at Gate D). 2026-12-08 Milestone 5 plan: keep parked |
| 2026-12-07 | Bulk actions from the AI assistant (one proposal changing several assets) | Repetitive changes across many assets take one request each | Multiplies the old → new review and stale-data cases; one action per proposal is enough for Gate C | Park (review at end of Milestone 4, unless Task 4.1 puts it in) |
| 2026-12-09 | Make `npm run db:migrate` (`prisma migrate dev`) work again | Creating a new migration fails: the shadow database has no `_prisma_migrations`, so migration `prisma_migrations_rls` can't apply there (Gate D finding F4) | Setup and deploys use `migrate deploy`, which works; no new migration is planned. The fix (wrap the statement in a check that the table exists) changes an applied migration's checksum, which needs updating in the dev, test and production databases | Park (fix before the next new migration) |
