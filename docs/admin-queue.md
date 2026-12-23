# Admin queue and report history

- The dashboard links all seven unresolved categories, including counts of **all** matching rows independent of its preview. A workshop may count in more than one category.
- The dated preview is the 12 oldest dated jobs across categories, with a stable tie-breaker. Pending workshop profile edits have no stored submission time, so the dashboard shows a separate, clearly undated preview of three records sorted by workshop name/ID. No new timestamp or status is synthesized.
- Reports offer open, closed, and all filters with independent counts and 30 rows/page. Open reports are oldest-submitted first. Closed/all reports are newest-submitted first; this is not a closure-date ordering (no closure timestamp exists). Each row has an explicit status; only open rows expose the resolution action. Page links retain the filter and out-of-range page numbers clamp to the available range.
- Workshop search retains status/edit and plan filters. Article search retains article kind and status.

## Isolated QA

Use a fresh migrated **empty** local PostgreSQL database named `cham_admin_queue_test`. No production connection, provider, or administrator credentials are required. The test only creates synthetic data on a loopback database; the browser test creates a temporary local session for the fixture administrator and removes it afterward.

```sh
DATABASE_URL=postgresql://queueqa@127.0.0.1:5491/cham_admin_queue_test npm run db:migrate
DATABASE_URL=postgresql://queueqa@127.0.0.1:5491/cham_admin_queue_test node --require ./scripts/no-server-only.cjs --import tsx tests/admin-queue.integration.ts
# Start an isolated production-build server on port 3162 with that same database and no live keys;
# the integration launcher coordinates production build slots.
BASE=http://127.0.0.1:3162 ADMIN_QUEUE_TEST_DB=postgresql://queueqa@127.0.0.1:5491/cham_admin_queue_test CHROME=/path/to/chromium node tests/admin-queue.e2e.mjs
```

Direct fixture: 8 new workshops, 5 edits, 15 pending products (all 12 globally oldest are products), 7 posts, 4 subscriptions, 67 open reports, 35 closed reports, 9 flagged comments. Equal timestamps exercise UUID tie-breaking. Assert 3/2/4 pages of open/closed/all respectively, no duplicates or omissions, out-of-range clamping, and counts independent of preview. The focused browser check verifies desktop/mobile links, actual report paging/filter reset, action availability only for open reports, and both search forms retaining their filters.
