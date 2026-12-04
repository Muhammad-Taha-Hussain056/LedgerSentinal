# LEDGER-02.2 atomic financial execution review

Prepared2026-12-03; execution approval received2026-12-04 in reply to the exact
package and precision request. SQL/grants applied; verification is COMPLETE/VERIFIED.
Authority includes the described owned test target class and valid retained
synthetic evidence, not resets/production/deployment.

## Concrete implementation

- P1-only LEDGER_UNIT_OF_WORK capability exposes atomic settlement and reversal.
  The full FINANCIAL_UNIT_OF_WORK token remains unbound until M2/M3 capabilities
  exist; no placeholder approveMatch/processAcceptedEvent implementation or future
  invoice tables are introduced. Internal reversal result includes created for
  later 201/200 handling; public ReversalResult fields remain unchanged.
- SERIALIZABLE read/write transactions; at most three TOTAL transactions including
  named identity-collision recovery. Retry whole callback and COMMIT for 40001/40P01;
  only exact source/settlement/reversal unique-index collisions trigger bounded
  reload recovery. Arbitrary23505/integrity/privilege errors do not retry.
- Connection failures with potentially ambiguous commit outcome are not replayed
  automatically. Safe typed domain failures contain no raw database diagnostics.
  HTTP problem mapping remains later application/API work; no new endpoint exists.
- Settlement locks accepted inbox, verifies source/provider/event identity and
  authoritative immutable payload, and compares every financial field including
  payer/reference and exact UTC microseconds. It inserts the header/two exact legs
  and commits COMPLETED/attempt/version/timestamps in the SAME transaction.
  Identical completed replay returns existing outcome without counter changes.
  Different delivery IDs for one identical settlement resolve the existing payment;
  changed evidence conflicts. FAILED/IGNORED are conservatively rejected in P1;
  general worker due-time, retry-cycle and ignored handling remain M2.
- **Precision decision approved2026-12-04:** Canonicalization pads
  representable instants, permits extra
  zero fractional digits without changing the instant, and rejects nonzero
  sub-microsecond precision rather than letting PostgreSQL round or using JS Date.
  Existing shared wire validation remains unchanged and accepts finer fractions;
  this proposed financial-operation rejection is an explicit resolution of the
  open precision mapping decision in P1 review section 8, not already approved
  behavior or support for every shared-contract-valid instant. Do not deliver
  or execute the package until this precision decision is approved with Gate C.
- Reversal locks original journal FIRST, requires PAYMENT, compares normalized
  existing reason, returns same-reason replay, conflicts for another reason, and
  inserts the full exact inverse legs/evidence. P1 invoice fields remain null.

## Narrow lock helper and grants

PostgreSQL requires UPDATE privilege for row-locking SELECT, including FOR UPDATE
([PostgreSQL16 SELECT](https://www.postgresql.org/docs/16/sql-select.html)). Existing
runtime journal UPDATE denial is retained. New
[0006 lock migration](../apps/api/drizzle/0006_ledger_original_row_lock.sql) creates
`public.lock_journal_for_reversal(uuid)` returning only existence while locking
that fixed journal row. It has no DML or dynamic SQL, uses SECURITY DEFINER owned
by the migration role, fixed pg_catalog search path and qualified public table;
PUBLIC execution is revoked immediately. Function permission is its only entry
point, not an advisory-lock substitute or a general elevated query executor.
[PostgreSQL function security](https://www.postgresql.org/docs/16/sql-createfunction.html)
requires this security-sensitive change to be concretely reviewed.

[New grants](../tools/database/ledger-02.2-runtime-grants.sql) add runtime INSERT
on journal_entries/postings and EXECUTE only on that helper. Runtime retains
SELECT on accounts; no account writes, journal/posting UPDATE/DELETE/TRUNCATE,
DDL/ownership/owner membership or trigger disabling. Existing engine immutable,
complete/balanced/inverse protections remain enabled. Existing inbox mutable
column grants suffice for the inbox row lock. No journal UPDATE grant is added.

## Exact execution package and sequence

[Runner](../tools/database/verify-financial-unit-of-work.mjs),
[68-input UTF-8 LF SHA-256 manifest](../tools/database/ledger-02.2-review.json),
and reviewed SQL/tests bind the concrete package. New target is fresh owned project
`ledgersentinel-p1-ledger-uow-20261203`, loopback 127.0.0.1:55432,
ledgersentinel_test. Refuse any existing project container/volume; prior retained
P0/inbox/ledger targets remain unchanged.

1. Verify all 68 input hashes before Docker or PostgreSQL access.
2. Start only pinned Compose PostgreSQL. Use already reviewed distinct private
   non-superuser owner/runtime bootstrap; passwords are random process-only values,
   bound/quoted server-side, never written to files/arguments/output.
3. As migration owner install unchanged 0000-0005 plus new 0006 through existing
   db:migrate. Apply prior grants then new INSERT/lock-helper grants.
4. Run baseline API suites excluding only the new UOW integration file, before
   retained account/financial fixtures. Prior partial-row tests remain rollback-only;
   privilege probes now allow INSERT/FK checks while still denying mutation/DDL.
5. Run the excluded UOW file explicitly next, so it is executed rather than skipped.
   Its beforeAll performs the exact controlled test-only initializer: two fixed
   accounts, BANK_USD/ASSET and UNAPPLIED_RECEIPTS_USD/LIABILITY. It then retains
   valid synthetic accepted events and UOW-committed payments/reversals to prove
   actual runtime visibility, identity recovery and concurrent operations. No
   invalid financial record is retained and no trigger is disabled.
6. Test-only transaction wrappers delegate to real transactions, inject two
   serialization faults AFTER all callback writes, or inject an incomplete extra
   header to force deferred COMMIT failure. They test actual rollback/retry/
   exhaustion with no production fault hooks. No claim of an injected half-row
   SQL-statement failure or real ambiguous network disconnect is made.
7. Close clients and stop only owned PostgreSQL even on failure; retain volume,
   accepted events and valid financial evidence. No down/reset/delete, production
   migration or deployment. Financial test rows are intentionally not removed.

Prepared [UOW integration tests](../apps/api/test/financial-unit-of-work.int.spec.ts)
cover real Nest capability binding, atomic outcome/counters/legs, replay, separate
identical deliveries, changed amount/payer/reference/microseconds, caller alteration,
real concurrent settlement/reversal, original evidence preservation, reason conflict,
reversal-of-reversal, function owner/security/PUBLIC ACL and ordinary-row-lock denial,
actual transaction retries/exhaustion and deferred commit atomicity. They have NOT
been executed. General M2 processing and P3 invoice coordination remain reserved.

After explicit execution approval, from project root:

```powershell
$env:ALLOW_TEST_DATABASE_MIGRATIONS = 'reviewed'
node tools/database/verify-financial-unit-of-work.mjs --apply-reviewed-ledger-uow
```

Any reviewed input change invalidates the package. Previous execution packets stay
frozen and refuse the expanded journal/source inputs; this is a new migration/
privilege/retained-fixture authority request, not an unchanged-SQL routine rerun.

## Observed verification

- Initial focused unit suite failed on missing implementation modules.
- Implemented exact-evidence/retry classification tests passed 12/12.
- Initial strict typecheck found optional-property/currency widening issues;
  corrected. Initial lint found unsafe test-mock typing; corrected. These failed
  results are retained as history, not passes.
- Final API typecheck/lint/build passed. Unit suite: 13 suites,156/156 passed,
  zero skips, 131.405s,exit 0. Syntax and 18 historical/current guard tests passed
  without service startup. Repeat generation: no schema changes.
- Independent security reviewer APPROVED static lock-helper/ACL/input/secret scope.
  Database verifier found no other transaction/SQL blocker; requested the direct
  ingestion contract input in fingerprints (now included) and an explicit precision
  decision (proposal above, still pending user approval). Reviewers ran no DB/tests.
- Actual new migration/grants, retained runtime writes and UOW PostgreSQL suite:
  NOT EXECUTED. P1 remains incomplete.

## First execution and unchanged rerun

Original approved project `ledgersentinel-p1-ledger-uow-20261203` applied reviewed
SQL/roles/grants. Tool runtime restarted during verification; gateway/health suite
reported1239.793s/1208.951s. Baseline280/281 passed, existing health test timed out
at5s; total2490.966s,exit1. UOW suite was not invoked. Original target stopped,
volume retained. This failed run is not a pass and does not establish UOW behavior.

No code, SQL or test deadline was changed. Fresh routine same-SQL verification is
running as `ledgersentinel-p1-ledger-uow-20261204-rerun`, with updated namespace and
runner fingerprint. All13 SQL/bootstrap/grant hashes and all test sources are
unchanged. Original manifest is preserved in ignored
`.superpowers/ledger-02.2-first-run-review.json`; current68-input manifest binds the
rerun. No previous target is reused/reset. Await actual results.

## Final verified run - 2026-12-04

First rerun stopped before Jest; read-only catalog inspection found zero committed
bootstrap roles/tables. Old generic diagnostics prevent naming its exact cause.
That target is stopped/retained. Runner now reports only fixed stages/validated
codes and probes host TCP readiness with at most5 read-only SELECT1 attempts before
BEGIN (connect3s,statement3s,query3.5s). Auth/SQL failures and all writes do not retry.
Diagnostic/readiness tests passed6/6; DB static review accepted scope after the
query timeout qualification was addressed. No app/assertion/SQL/grant changes.

All13 SQL/bootstrap/grant digests remained identical to the approved package.
Current68-input packet uses fresh project
`ledgersentinel-p1-ledger-uow-20261204-rerun2`. Original/rerun1 manifests are retained
in ignored `.superpowers` artifacts. No old target/volume was reused or reset.

Final actual baseline:21 suites,281/281 tests,zero skips,45.656s,exit0. Followed by
actual UOW suite:1 suite,14/14 tests,zero skips,10.212s,exit0. Combined22 suites,
295 tests; no planned case was skipped. The prior health test passed unchanged.
Runtime durable transactions, identity replays/conflicts, concurrent settlements
and reversals, original immutability, narrow helper/ACL, real rollback retries/
exhaustion and deferred COMMIT failure passed. Two-account fixture initialization
and valid financial evidence are retained; final owned service stopped. All three
owned targets retained. No production/reset/deletion/deployment authority used.

LEDGER-02.2 is VERIFIED. Earlier NOT EXECUTED/pending text above is preparation
history, superseded by this actual result. P1 remains incomplete; next LEDGER-03.1.

Final post-run checks: API typecheck/lint/build passed; all21 historical/current
guards passed,zero skips. Review fingerprints and seven-snapshot lineage verified.
