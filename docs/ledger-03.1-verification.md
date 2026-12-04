# LEDGER-03.1 PostSettledPayment verification

Date:2026-12-04. P1 trusted application operation only; no new HTTP endpoint, SQL,
grants, database tables, auth, UI, queue worker, M2/M3 behavior or module composition.

## Implementation

- Injectable PostSettledPayment consumes only the postSettledPayment capability
  through LEDGER_UNIT_OF_WORK. Validates source UUID/strict command+settled-event
  shape; rejects caller-supplied posting arrays. Canonicalizes exact positive USD,
  optional evidence and the approved timestamp mapping, then delegates exactly
  once and returns the atomic created/existing result without retry/emission.
- Pure domain money helper defines fixed bank debit/unapplied-receipts credit
  through shared bigint cents. Existing infrastructure now uses that SAME helper
  instead of duplicating settlement leg arithmetic. No account IDs/posting arrays
  enter the application command.
- Existing canonical settlement normalizer moved to pure domain/settlement.ts;
  only the relative error import changed. Infrastructure retains compatibility
  exports. Input/source identity and microsecond rules are unchanged from approved
  LEDGER-02.2, including rejecting nonzero finer precision rather than rounding.
- Reuses LedgerOperationError. No redundant exceptions.ts or generic CRUD scaffold.
  Production feature-module wiring remains LEDGER-04.3 as planned.

## Checks and runtime regression scope

Initial named test failed because domain/money did not exist. Implemented focused
suite passed 26/26 using real Nest test DI and a mocked capability. Covers exact
0.10/0.20/max equal-opposite legs, normalization, invalid sign/precision/exponent/
nonfinite/number/currency/source/root/unsupported-event input, timestamp precision,
new/existing result identity and typed error propagation without application retry.
API typecheck/lint/build passed after implementation; final integration edit
typecheck/lint also passed. All 27 historical/current guard cases passed; actual
runtime regression then passed as recorded below.

Prepared one extra real-runtime case in financial-unit-of-work.int.spec.ts supplies
PostSettledPayment through the test module, runs settlement and replay against the
real port/DB and checks COMPLETED counters and exact 0.20/-0.20 legs. No production
module activation or HTTP/browser journey is claimed.

Routine [runner](../tools/database/verify-post-settled-payment.mjs) and
[73-input UTF-8 LF SHA-256 manifest](../tools/database/ledger-03.1-review.json)
bind the new application/domain sources and test. All 13 SQL/bootstrap/grant hashes
were compared IDENTICAL to the already approved 02.2 package. No new schema,
privilege or precision decision, hence no new Gate C authority is inferred/requested.
This is bounded routine verification of the same authorized SQL and valid retained
synthetic fixture class on a fresh owned namespace.

Target:`ledgersentinel-p1-settlement-usecase-20261204`, loopback55432,
ledgersentinel_test. Same separate non-superuser owner/runtime roles; process-only
random passwords, exact fingerprints, safe stage/code diagnostics, bounded read-only
host readiness before BEGIN, no write replays, existing-namespace refusal and
stop-only/retain-volume cleanup. Prior approved targets remain stopped/retained.

Run baseline first, then the explicitly selected real UOW/application suite after
its controlled two-account initializer. Retain only valid committed financial
fixtures; never disable protections/delete/reset. Each planned suite is executed.

```powershell
$env:ALLOW_TEST_DATABASE_MIGRATIONS='reviewed'
node tools/database/verify-post-settled-payment.mjs --verify-reviewed-settlement
```

Independent DB extraction/static review PASSED: the pure normalizer body and
exact arithmetic are unchanged, transaction/reversal/SQL/grants unchanged; reviewer
performed no builds/tests/database commands. Actual runner output passed as recorded below.
No actual new PostgreSQL success, durable application effect or P1 completion is
claimed until the runner output is inspected. Next task after verification is
LEDGER-03.2 ReversePayment; the P1 API/UI/browser flow remains pending.

## Owned network allocation correction

First startup failed before PostgreSQL/SQL/Jest because Docker default subnet
pools were fully allocated by existing networks. No target container/volume was
created. Existing resources were not deleted/pruned or reconfigured.

Read-only Docker subnet and host-route inventory identified non-overlapping
10.250.0.0/28. A task-only
[Compose override](../tools/database/ledger-03.1-network.json) sets ONLY the owned
project default bridge IPAM subnet. Base Compose and service definitions remain
unchanged. The override is an extra fingerprinted input (73 total) and used for
all runner inventory/start/stop commands. Merged Docker Compose configuration
verified PostgreSQL still exposes only 127.0.0.1:55432; namespace had no containers/
volumes before retry. Independent static review approved this isolated network
scope. An initial broad read-inventory automatic approval review timed out;
narrow read-only inventory commands were then approved/executed successfully.
No approval rejection remains unresolved and no action was bypassed.

Same namespace remains fresh because initial network creation failed without
resources. The runner now uses the reviewed override and unchanged 13 SQL/grant
hashes. Original 72-input manifest is preserved in ignored
`.superpowers/ledger-03.1-default-network-review.json`. No database resets,
volume/network deletion, daemon configuration or production operations occurred.

## Final actual result - 2026-12-04

Final baseline 22 suites307/307 tests passed,zero skips,28.25s,exit0. Then runtime
UOW/application suite 1 suite,15/15 passed,zero skips,5.533s,exit0. Combined 23 suites,
322 tests; every planned suite executed. Real PostSettledPayment DI/commit/replay
and all prior durable identity/concurrency/rollback/privilege/COMMIT cases passed.
PostgreSQL stopped; valid records and owned volume/network retained.

API typecheck/lint/build passed; final integration type/lint and runner syntax passed.
Guard suite27/27 passed; explicit override merged config and all 73 fingerprints
checked. No SQL/grant hash change, production operation, reset or deletion.
LEDGER-03.1 is VERIFIED; preparation-pending language above is superseded by these
actual results. Next LEDGER-03.2. P1 is not complete and has no phase PR yet.
