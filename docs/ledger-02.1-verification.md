# LEDGER-02.1 read repository verification

Date: 2026-12-03. Scope: approved P1 immutable read projections only.
No new tables, SQL migrations, privileges, write operations, routes or UI.

## Delivered behavior

- Domain ports and Symbol tokens for account pages, filtered journal pages and
  journal detail. Missing detail returns null; application not-found mapping is
  the later read-use-case task. No generic CRUD or ORM handles leave infrastructure.
- Nest DatabaseModule binds/exports the two adapters using useClass.
- Production read operations use one REPEATABLE READ, READ ONLY transaction per
  operation. Page/count share filters and a snapshot; detail header/relationship
  and bounded account-linked legs share one snapshot. Ordering uses creation time
  then UUID descending; detail legs use account code then posting ID.
- Account balances aggregate every posting before pagination. Exact numeric text
  is normalized with bigint cents; liabilities retain negative net-debit balance.
  Empty/unused accounts show canonical zero. No number conversion for money.
- Journal amounts remain positive header magnitudes; reversals link in both
  directions. UTC SQL formatting retains six fractional timestamp digits even
  under non-UTC sessions. Detail preserves nullable evidence, actor and reason.
- Safe integer count/offset guards refuse unsupported ranges rather than silently
  rounding or capping pages. Empty and out-of-range pages preserve truthful totals.

## Focused aggregate contract correction

Two permitted payments of 9999999999999999.99 produce a bank balance of
19999999999999999.98. The former account output reused an individual-payment
money cap, although approved financial rules have no cumulative account cap.
The focused regression failed for both positive/negative exact aggregates first.

Ruling: add a balance-specific canonical exact decimal-string output schema and
use it only for AccountView.netDebitBalance. Keep all individual payment, journal,
posting and input money limits unchanged. This corrects representation of an
already valid ledger state; it does not add a financial operation or stored schema.

The optional preference question received no reply during independent work; after
reasonable response time, the implementation assumption was stated and recorded.
No unanswered question is recorded as user approval. The output shape stays an
exact decimal string. A focused contract reviewer approved this narrow correction.

The reviewer's proposed trailing-line-terminator issue did not reproduce: all four
new LF/CR/U+2028/U+2029 cases passed against the unchanged implementation. Mapping
newline rejection also passed. No unnecessary format change was made; regressions
are retained, and the reviewer independently retracted that finding.

## Exact routine verification package

[Runner](../tools/database/verify-ledger-reads.mjs) and
[57-input UTF-8 LF SHA-256 manifest](../tools/database/ledger-02.1-review.json)
include new adapters/ports/DI/module/tests and relevant shared-contract sources.
All eleven SQL/bootstrap/grant file digests were compared with the approved
[LEDGER-01.3 packet](ledger-01.3-migration-review.md) and are IDENTICAL. This is
routine testing of already authorized SQL on the same owned synthetic target
class, not a new migration or grant authorization.

Fresh project `ledgersentinel-p1-ledger-reads-20261203`, loopback55432,
ledgersentinel_test. Same separate private migration/runtime roles, process-only
random passwords, pinned Compose PostgreSQL, existing-namespace refusal and
stop-only/retain-volume cleanup. No prior target is modified or reset.

The runner installs unchanged 0000-0005 and the already reviewed grants, then runs
the full API suite. Runtime financial tables remain SELECT-only. No initializer,
financial seed, database reset, production operation or deployment.

```powershell
$env:ALLOW_TEST_DATABASE_MIGRATIONS = 'reviewed'
node tools/database/verify-ledger-reads.mjs --verify-reviewed-ledger-reads
```

A preliminary guard run correctly refused a stale fingerprint after a new test
was added. The reviewed inputs were then refreshed; all fifteen guards passed
before any database startup. This fail-closed result is not counted as a pass.

## Evidence and limits

- Initial mapper test: expected missing-module failure before implementation.
- Initial typecheck: currency literal widened to string; corrected, then passed.
- Focused mapping tests: 12/12 pass (exact aggregate, malformed projection, zero,
  safe offset/count and metadata cases).
- API typecheck/lint/build pass; unit suite 12 suites, 144/144 pass, zero skips.
- Aggregate contract RED: two expected failures for valid large balances; GREEN
  initial full suite 137/137. Final expanded contract suite: 141/141 passed,zero skips; type/lint/build pass.
- New runner syntax and fifteen historical/current guard tests pass, no skipped tests.
- Database verifier PASSED static query/transaction/DI/runner review. Contract
  reviewer APPROVED after independently retracting the unreproduced format issue.
  Reviewers ran no repository builds/tests/database operations.
- Full PostgreSQL-backed API verification:20 suites,269/269 passed,zero skips,
  85.648s,exit 0. Includes all 6 new repository cases. Owned database stopped and
  retained. No new SQL/grants or prior-target modifications.
- Compiled contract exports:3/3 pass. Main Next production and separate compiled-
  contract Next consumer builds both passed,exit 0.

Populated repository cases use migration-owner rollback-only transactions with
injected transaction handles; nested repository reads use savepoints there. These
prove SQL/projection behavior and do not prove populated runtime visibility,
production root isolation under a concurrent commit, or successful durable writes.
The real Nest runtime-role case proves Symbol resolution and empty/missing reads.
Later atomic unit-of-work/operation tests must establish durable writes and
concurrency. No BFF/API/browser financial journey or P1 completion is claimed.
