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
| 2026-12-03 | Per-organization editable asset categories | Agencies may classify assets differently from the fixed list | MVP uses a fixed enum with an `OTHER` value; editable categories need a management UI and changes to CSV validation | Park (review at end of Milestone 3) |
| 2026-12-03 | Separate client/account owner field on assets | Track which client an asset belongs to, separately from the staff member responsible for it | MVP has one nullable assignee (the responsible person); a client entity is a new concept | Park (review at end of Milestone 3) |
| 2026-12-03 | Restore (unarchive) archived asset | An asset archived by mistake, or a domain conflict with an archived asset, can't be resolved in the app | MVP archive is one-way; restore adds a new action, permission, and activity type | Park (review at end of Milestone 3) |
| 2026-12-03 | Protect the public demo sign-up from spam | An open sign-up on the public demo can be abused by bots or junk accounts | Only matters once a public demo exists (Gate D); not needed for local MVP flows | Park (review when planning Milestone 5 / Gate D). Note 2026-12-04: Task 1.4 put a public Vercel URL up early; still parked, only the skeleton is exposed |
| 2026-12-06 | Clean up e2e sign-up users in the test database | Every Playwright run (now also in CI) leaves synthetic users and workspaces behind, so the test database keeps growing | Tests pass regardless; cleanup needs a tagged teardown and care not to race a parallel run | Park (review at end of Milestone 3) |
