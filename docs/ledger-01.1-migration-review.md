# LEDGER-01.1 migration execution review

Date: 2026-12-02. Schema design: already approved in [P1 schema review](p1-schema-review.md).
Execution status: APPROVED, APPLIED AND VERIFIED. The user continued in reply
to the concrete execution approval request; scope is this exact owned local package.

## Delivered offline

- `accounts`: six columns; fixed BANK_USD/ASSET and UNAPPLIED_RECEIPTS_USD/LIABILITY
  pairs; unique code; USD, trimmed name and finite creation time checks.
- `journal_entries`: thirteen columns; PAYMENT/REVERSAL fields and trusted actors;
  unconstrained numeric, explicit special-value rejection, positive magnitude,
  scale at most two and maximum 9999999999999999.99; USD; optional trimmed evidence;
  finite string-mapped timestamps; source-event/self RESTRICT foreign keys.
- Three partial identity uniqueness indexes and three journal query indexes;
  two account indexes. No rounding numeric typmod or JavaScript money conversion.
- Generated [0002 SQL](../apps/api/drizzle/0002_ledger_accounts_journals.sql)
  and snapshot/journal follow the unchanged inbox migrations 0000/0001.
- Prepared [engine tests](../apps/api/test/journal-schema.int.spec.ts) exercise
  amount, kind, identity, FK, text, enum, physical type, ownership and runtime rights.
  They do not provision, migrate, reset or grant permissions themselves.

## Exact execution and target

The [guarded runner](../tools/database/verify-journal-schema.mjs) verifies the
[29-input SHA-256 manifest](../tools/database/ledger-01.1-review.json) before Docker
or PostgreSQL access. Each hash covers UTF-8 text normalized to LF. Inputs include
Compose/config/lock/target guards, all three migrations and snapshots, schema
exports, integration fixtures/tests, bootstrap/grants and the runner itself.

Target: fresh owned Compose project `ledgersentinel-p1-ledger-011-20261202`,
loopback `127.0.0.1:55432`, database `ledgersentinel_test`. Refuse an existing
project container or volume. Existing inbox/P0 projects and volumes are retained.
No down/reset/delete or production target is permitted.

1. Start only the pinned Compose PostgreSQL service on the fresh owned target.
2. Reuse the reviewed inbox [role bootstrap](../tools/database/ingestion-01-bootstrap.sql):
   distinct non-superuser migration owner and runtime role; PUBLIC database/schema
   privileges revoked. Passwords are generated in process, bound/quoted server-side,
   never written to credential files, arguments or output.
3. Run existing `npm --prefix apps/api run db:migrate` as the migration owner.
   Fresh target receives unchanged 0000/0001 plus new 0002; no prior target is modified.
4. Apply inbox grants, then the new [ledger read-only grants](../tools/database/ledger-01.1-runtime-grants.sql).
   Runtime gets SELECT only on accounts/journals; no financial INSERT/UPDATE/DELETE,
   TRUNCATE, REFERENCES or TRIGGER rights. No initializer or financial seed is run.
5. Run the full API suite. Row-constraint tests use migration-owner transactions
   that always roll back. Runtime permission tests use the actual runtime role.
6. Close connections and stop only the owned service, even after failure;
   retain the owned volume and migration/test evidence.

After explicit approval, execute in PowerShell from the project root:

```powershell
$env:ALLOW_TEST_DATABASE_MIGRATIONS = 'reviewed'
node tools/database/verify-journal-schema.mjs --apply-reviewed-ledger-01.1
```

Do not execute before Gate C approval. Any changed reviewed input invalidates this
package. A new fresh-target class or changed SQL requires another concrete review.
The old inbox packet remains frozen; its guard test now proves it refuses the
expanded schema/metadata. This new package supersedes it for current full-suite runs.

## Limits and remaining work

This slice defines row storage constraints only. Immutability, posting constraints,
deferred journal completeness, reversal target kind/equal magnitude/original time
and inverse postings remain LEDGER-01.2/01.3. No runtime journal write is enabled
before those protections. Exactly two account existence is established by a later
controlled initializer; unique restricted codes currently prove at most two.
No repository, endpoint, frontend, ingestion worker, reconciliation table or
financial workflow has been added. P1 remains incomplete.

## Verification record

- Initial new offline boundary test failed because account schema did not exist.
- Implemented boundary tests passed 3/3; db:generate produced 0002 offline.
- Initial typecheck found a widened enum in a test fixture; corrected with a literal
  type. This failed result is not a pass.
- New and historical runner guards passed 6/6 without startup or migration.
- Typecheck, lint and build passed after correcting the test fixture enum,
  unsafe asymmetric matcher and multiline call formatting. Initial failures were
  corrected and are not counted as passing runs.
- Unit tests: 10 suites, 130/130 passed, zero skips; no integration suites invoked.
- Second generation: no schema changes, nothing to migrate.
- Independent database verifier: PASSED static review, no concrete blocker;
  it performed no builds, tests or database operations.
- Approved guarded runner applied the exact reviewed package on the fresh named
  target. Full PostgreSQL-backed API run: 14 suites, 209/209 tests passed, zero
  skips, 13.352s, exit 0. Includes all 49 new journal engine cases.
- Runner stopped the owned PostgreSQL service and retained its volume; no reset,
  deletion or production operation. Later migration packages remain separately gated.
