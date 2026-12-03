# LEDGER-01.3 migration execution review

Date: 2026-12-02. Design approval already recorded in [P1 schema review](p1-schema-review.md).
Execution status: APPROVED, APPLIED AND VERIFIED on 2026-12-03. The user
continued in reply to the concrete execution request for this exact local package.

## Exact change

[Custom migration 0005](../apps/api/drizzle/0005_ledger_balance_and_reversal.sql)
adds two invoker-rights functions and two AFTER INSERT ROW constraint triggers,
one each on journal_entries and postings, DEFERRABLE INITIALLY DEFERRED. All
relations/function calls are schema-qualified; functions use pg_catalog search
path and fixed sanitized 23514 errors with named constraints.

- Require exactly two distinct permitted account legs, exact zero sum and exact
  header magnitude/account signs. PAYMENT debits bank and credits unapplied
  receipts; REVERSAL uses the opposite signs.
- REVERSAL target must be PAYMENT; magnitude, currency and settlement instant must
  match exactly, including microseconds. Original requires two legs, and each
  reversal leg must negate its original on the same account.
- Preserve existing unique settlement/source/reversal identities, unique journal/
  account pairs and unconditional journal/posting UPDATE/DELETE rejection. At most
  two permitted accounts plus permanent pair uniqueness reject later append.
- Refuse installation if either financial table already contains rows: this
  package targets a fresh empty financial store and does not retrospectively
  validate, rewrite or remove historical evidence.

Pending events inspect final stored state, with no early WHEN condition. PostgreSQL
permits [deferred AFTER ROW constraint triggers](https://www.postgresql.org/docs/16/sql-createtrigger.html)
and [forcing pending events with SET CONSTRAINTS](https://www.postgresql.org/docs/16/sql-set-constraints.html).

## Prepared verification and limits

[Balance tests](../apps/api/test/ledger-balance.int.spec.ts),
[reversal tests](../apps/api/test/ledger-reversal-invariant.int.spec.ts) and
[synthetic helper](../apps/api/test/ledger-invariant-fixture.ts) cover deferred
construction, cent/maximum precision, empty/one-leg/imbalanced/wrong-magnitude/
swapped-sign journals, multiple headers, individually forced posting-trigger
coverage, immediate-mode rejection, permanent pair append rejection, exact inverse
reversals, wrong magnitude/direction/time, reversal-of-reversal, missing original
legs and duplicate reversal identity. Catalog checks cover both trigger tables,
INSERT/ROW/AFTER events, deferrability, enabled state and function security/owner.

Valid-state tests force checks inside rollback-only transactions. Actual invalid
COMMIT cases test empty/one-leg journals, assert the PostgreSQL error, then query
that all attempted event/account/journal/posting IDs are absent. Installed Drizzle
0.45.4 node-postgres transaction implementation uses a dedicated pool connection,
issues ROLLBACK after a failed COMMIT and releases it in finally; that code was
inspected. No failed transaction is reused without cleanup.

No successful durable financial COMMIT, two-session reversal race, application
unit of work or runtime financial INSERT is claimed by these tests. Those remain
later ledger repository/operation evidence. Prior row-constraint tests retain
rollback-only partial fixtures; they never disable triggers to persist bad data.
USD-only row checks retain currency enforcement; no unsupported currency fixture
is introduced just to exercise a cross-row comparison.

## Exact execution package

[Runner](../tools/database/verify-ledger-invariants.mjs),
[42-input UTF-8 LF SHA-256 manifest](../tools/database/ledger-01.3-review.json),
and [grants](../tools/database/ledger-01.3-runtime-grants.sql).

Target: fresh owned Compose project `ledgersentinel-p1-ledger-013-20261202`,
loopback `127.0.0.1:55432`, database `ledgersentinel_test`. Refuse existing owned
containers or volumes. Retain all earlier P0/inbox/ledger targets unchanged.

1. Check all fingerprints before Docker/PostgreSQL access, start only the pinned
   Compose PostgreSQL service for this fresh namespace.
2. Reuse reviewed distinct non-superuser owner/runtime role bootstrap. Passwords
   remain process-only random values, bound/quoted server-side, never in files,
   arguments or output. PUBLIC CREATE/TEMP/schema rights remain revoked.
3. Run existing `npm --prefix apps/api run db:migrate` as owner: unchanged 0000-0004
   plus new 0005. Preflight confirms empty financial tables without removing rows.
4. Apply reviewed prior grants plus new function grants. PUBLIC function execution
   is revoked; runtime gets explicit execution and financial SELECT only. Enabling
   financial INSERT belongs to the later reviewed unit-of-work package; no public
   operation or initializer is created here.
5. Run full API suite. Owner row/deferred probes roll back; invalid COMMIT probes
   fail and prove atomic absence. No financial seed or destructive reset.
6. Close connections, stop only the owned service and retain its volume even if
   tests fail. No down/delete/production migration/deployment.

After explicit approval, from the root in PowerShell:

```powershell
$env:ALLOW_TEST_DATABASE_MIGRATIONS = 'reviewed'
node tools/database/verify-ledger-invariants.mjs --apply-reviewed-ledger-01.3
```

Do not execute before separate authorization. A changed reviewed input invalidates
the packet. Executed earlier packets remain frozen and their guards now refuse
the changed migration journal; current full-suite runs use this new package.

## Actual verification record

- Generated custom migration artifact and metadata offline; repeat generation
  reported no schema changes. No schema/table/column additions in this slice.
- Unit tests: 11 suites, 132/132 passed, zero skips; integration suites excluded.
- Syntax and 12 packet guards passed without startup/migration.
- Initial lint found one unused test import; corrected. Not counted as a pass.
- Typecheck/lint/API build passed after that correction. Independent database
  verifier PASSED static SQL/security/metadata/runner review, no concrete blocker;
  it ran no builds, tests or database operations.
- Approved guarded runner applied the unchanged 42-input package on its named
  fresh owned target. Full API: 18 suites, 251/251 tests passed, zero skips,
  51.355s, exit 0. Includes 23 deferred balance/reversal cases and actual failed
  COMMIT/fixture-absence proof. No successful durable commit/concurrency claim.
- Owned PostgreSQL stopped and volume retained; no reset/delete/production work.
- P1 remains incomplete; later backend/UI/browser work stays in P1 before P2.
