# LEDGER-01.2 migration execution review

Date: 2026-12-02. Schema design already approved in [P1 schema review](p1-schema-review.md).
Execution status: APPROVED, APPLIED AND VERIFIED. The user continued in reply
to the concrete execution request; authority is scoped to this local package.

## Exact change

- [Postings schema](../apps/api/src/database/schema/postings.schema.ts): five
  columns, UUID defaults, finite creation time with string/microsecond mapping,
  nonzero signed unconstrained numeric, explicit special-value rejection, maximum
  absolute magnitude 9999999999999999.99 and scale at most two. No money rounding.
- [Generated 0003](../apps/api/drizzle/0003_ledger_postings.sql): RESTRICT FKs to
  journals/accounts; unique journal/account pair, account-history and creation indexes.
- [Custom 0004](../apps/api/drizzle/0004_ledger_immutability.sql): unconditional
  BEFORE ROW UPDATE/DELETE rejection on journal entries and postings, including
  no-op updates. Invoker function, fixed pg_catalog search path, fixed sanitized
  message and SQLSTATE 23514/constraint financial_history_immutable. No account
  mutation engine trigger is added; account runtime access remains read-only.
- [Prepared engine tests](../apps/api/test/ledger-immutability.int.spec.ts): signed
  precision/limit/null/special-value rejection, timestamps, FKs/pair uniqueness,
  owner mutation denial and unchanged evidence after savepoint recovery; separate
  actual runtime privilege catalog and rollback-only negative write/DDL probes.
- Existing journal deletion regression now expects engine immutability 23514,
  rather than the former FK 23503 ordering. Missing-target and catalog checks
  retain RESTRICT evidence. No trigger is disabled to reproduce former ordering.

## Exact execution package and target

[Runner](../tools/database/verify-ledger-immutability.mjs),
[36-input UTF-8 LF SHA-256 manifest](../tools/database/ledger-01.2-review.json),
and [runtime grants](../tools/database/ledger-01.2-runtime-grants.sql).

Fresh owned Compose project `ledgersentinel-p1-ledger-012-20261202`, loopback
`127.0.0.1:55432`, database `ledgersentinel_test`. Existing project containers or
volumes cause refusal. No prior retained P0/inbox/ledger target is modified.

1. Verify exact input hashes before Docker/PostgreSQL access.
2. Start only the pinned Compose PostgreSQL service on this fresh owned target.
3. Reuse reviewed role bootstrap with distinct non-superuser migration/runtime
   logins. Random credentials are generated in process, bound/quoted server-side,
   never stored in files, passed as arguments or printed. PUBLIC CREATE/TEMP and
   schema permissions remain revoked; no runtime owner membership.
4. As migration owner, run existing `npm --prefix apps/api run db:migrate` to install
   unchanged 0000-0002 and new 0003/0004. Prior SQL packages stay frozen.
5. Apply prior inbox/01.1 grants and new 01.2 grants. Accounts, journals and postings
   are SELECT-only for runtime. Trigger function PUBLIC execution is revoked;
   runtime receives explicit execution only, no DDL/table mutation rights.
6. Run the full API suite. Owner row fixtures/negative mutation tests always roll
   back. Runtime catalog evidence precedes negative TRUNCATE/DDL tests; all probes
   run inside rollback-only transactions/savepoints. No initializer/financial seed.
7. Close connections, stop only this owned service and retain its volume, even on
   failure. No down/reset/delete or production operation.

After explicit approval, from the project root in PowerShell:

```powershell
$env:ALLOW_TEST_DATABASE_MIGRATIONS = 'reviewed'
node tools/database/verify-ledger-immutability.mjs --apply-reviewed-ledger-01.2
```

Do not execute until separately authorized. Any reviewed input change invalidates
this package. The executed 01.1 packet stays frozen and now intentionally refuses
the changed schema/journal/test inputs; new full-suite runs use this new packet.

## Boundaries

This is the second storage slice. Deferred exactly-two-posting completeness,
correct account/sign mapping, exact balance, no later append, valid PAYMENT-only
reversal targets and inverse equal reversals remain LEDGER-01.3. Partial journals
are used only by owner rollback-only row tests until then. Runtime financial
writes stay disabled. No repository/API/UI/queue/reconciliation work is claimed,
and P1 remains incomplete. No new schema approval is required for this approved
slice; only execution approval for the concrete package remains.

## Verification

- Initial offline postings test failed because the schema module did not exist.
- Implemented postings boundary tests passed 2/2.
- Offline generation produced 0003 and custom 0004 artifacts/metadata.
- Syntax and nine historical/current packet guards passed; no startup/migration.
- Typecheck/lint/API build passed; compiled contracts consumer included.
- Unit tests: 11 suites, 132/132 passed, zero skips; DB suites excluded.
- Repeat generation reported no schema changes, nothing to migrate.
- Independent database verifier PASSED static schema/SQL/runner review, no concrete
  blocker. It ran no builds, tests or database operations.
- Approved guarded runner applied the unchanged 36-input package to its fresh
  owned target: full API 16 suites, 228/228 tests passed, zero skips, 12.604s,
  exit 0. Includes 17 new engine tests and two new offline boundary tests.
- Owned PostgreSQL was stopped; volume retained. No reset/deletion/production
  changes. Later migration packages still require separate execution authority.
