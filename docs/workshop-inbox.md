# Workshop message history and concurrent replies

The workshop message page has three tabs: unanswered, completed (answered and closed), and lost-code requests. Each query is scoped by workshop and guest-preview restrictions in SQL before applying pagination. Counts and page rows are read from a single repeatable-read, read-only snapshot per request. The list uses 30 items per page with deterministic timestamp/ID ordering (claim queue keeps open requests ahead of older history); links preserve the active tab and reset to page 1 when switching. A requested page beyond the current total clamps to the last page instead of hiding rows. Counts show unanswered/completed and open/total claim requests; completed cards explicitly distinguish answered and closed. A busy inbox can change between page requests, so counts are current at the time each page loads.

The reply and close actions only transition a matching **new** inquiry in the seller's workshop. If another tab has already answered or closed it, the later action reports that the message was already handled and never overwrites or reopens it. Registered-user notification commits in the same transaction as the winning reply; the existing optional guest-email behavior follows the committed reply, with its existing one-time opted-in/verified checks. Other inquiry kinds cannot be published to public Q&A. Closing a fresh message returns explicit confirmation. Claim-request approval/evidence rules are unchanged; only list count/filter/pagination changes.

## Local QA

Use a fresh disposable PostgreSQL database named `cham_inbox_test`, localhost only. Run migrations and seed villages with demo import flags disabled. Then run:

```sh
export INBOX_FIXTURE=/tmp/cham-inbox-local-fixture.json
node --require ./scripts/no-server-only.cjs --import tsx tests/inquiry-inbox.integration.ts
# Run the built app locally against the same DB, no external mail provider.
BASE=http://127.0.0.1:3138 INBOX_TEST_DB=postgresql://localhost:5473/cham_inbox_test node tests/inquiry-inbox.e2e.mjs
```

Direct fixture checks 112 newer and 34 older messages before transitions, stable tie ordering across four pages, 65 claim requests over three pages, guest visibility, foreign workshop scope, simultaneous replies, stale close/reopen, one notice, non-question privacy and guest opt-in preservation. Browser test traverses old history and claims in desktop English and iPhone Vietnamese, checks guest access, and performs stale answer/close from two separately authenticated contexts. Temporary local sessions only (mode 0600), no real accounts or external mail. The fixture mutates only this isolated DB and is not intended to run against a populated environment.
