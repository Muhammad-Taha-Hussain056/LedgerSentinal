# INGESTION-01 migration execution review

**Prepared:** 2026-12-01. **Review/handoff finalized:** 2026-12-02.
**Schema authority:** The user approved [p1-schema-review.md](p1-schema-review.md)
and instructed implementation. Schema implementation/offline generation is authorized.
**Execution status:** APPROVED, APPLIED and VERIFIED. Final full-suite rerun passed.
Independent static SQL and timing-correction reviews PASSED.
The user approved this concrete Gate C execution by continuing in reply to its
execution request. Actual results are recorded below; static checks alone are not
database verification.

## Exact scope and target

- One application table: public.webhook_events, plus ingestion_status enum and its
  indexes/checks. No accounts, journals, postings, invoices, links, queue or Redis.
- Original approved project: `ledgersentinel-p1-inbox-20261201` (now stopped/retained).
- Fresh verification rerun: `ledgersentinel-p1-inbox-20261202-rerun`. Same SQL,
  database name, port and role boundary; no reuse/reset of the first volume.
- The repository's exact docker-compose.yml and pinned PostgreSQL 16.15 image.
- Loopback `127.0.0.1:55432`, database `ledgersentinel_test` only.
- Bootstrap role `ledger_test`; separate non-superuser/non-owner runtime role
  `ledgersentinel_runtime` and object-owning migration role `ledgersentinel_migrator`.
- The runner refuses an existing project container or volume; no reuse, reset,
  deletion, production migration, shared database or deployment is included.

The December 1 read-only Docker inspection found no container under this proposed
project name. The runner repeats container/volume checks before any startup. A port
conflict stops its attempt; it does not stop another project's services.

## Ordered operations for approval

1. Validate the exact acknowledgement, reviewed environment flag and all 23 file
   fingerprints in [ingestion-01-review.json](../tools/database/ingestion-01-review.json).
   Fingerprints are SHA-256 over UTF-8 contents with LF line endings, including
   generated SQL, Drizzle journal/snapshots, the schema, tests and runner.
2. Start only the owned PostgreSQL service with a new process-only random bootstrap
   password. No migration occurs automatically on Compose startup.
3. Run [bootstrap SQL](../tools/database/ingestion-01-bootstrap.sql) in a transaction
   as ledger_test: require the exact test database/user, refuse existing named roles
   or inbox table, create the two roles, restrict PUBLIC database/schema privileges,
   grant only migrator DDL and runtime connection/schema usage, secure defaults.
4. Provision distinct random role passwords in process, passed as query parameters
   into transaction-local configuration and safely quoted by server-side format.
   They are not command arguments, files, defaults or tool output. Commit bootstrap.
5. Run the existing `npm --prefix apps/api run db:migrate` as the guarded migration
   role using the exact reviewed Drizzle journal: 0000 creates the inbox schema;
   0001 installs the immutable identity/content trigger. Migration bookkeeping is
   tool metadata under the migration owner, not a seventh product table.
6. Apply [runtime grants](../tools/database/ingestion-01-runtime-grants.sql) as the
   migration owner after both migrations. Runtime may SELECT/INSERT the inbox and
   UPDATE only status/counter/version/due/outcome/timestamp columns. No DELETE,
   TRUNCATE, ownership, CREATE, privileged membership or trigger disabling.
7. Run the full API Jest suite with the installed inbox package and separate roles.
   The new [PostgreSQL suite](../apps/api/test/inbox-schema.int.spec.ts) checks defaults,
   exact JSON/time/bigint mapping, duplicate identity, owner-level immutable-field
   trigger rejection, storage constraints and runtime privilege boundaries.
8. Stop the owned PostgreSQL service even after an error; retain its container,
   network, volume and synthetic records. Close owned connections. Never use down,
   volume removal or a data-reset command.

Migration search_path is public then pg_catalog so Drizzle's unqualified table
creation targets the owned public schema. Runtime lookup is pg_catalog then public;
its CREATE privileges are absent. The trigger itself uses SECURITY INVOKER and a
pg_catalog-only search_path, with no dynamic SQL or privileged definer behavior.

## Reviewed SQL fingerprints

| File | SHA-256 (UTF-8 LF) |
| --- | --- |
| [apps/api/drizzle/0000_inbox_schema.sql](../apps/api/drizzle/0000_inbox_schema.sql) | `e100aaaf0f3ceb1d6944d7a14ba584c6738df0fe18f2390db4fb3e4f8a2d376c` |
| [apps/api/drizzle/0001_inbox_immutability.sql](../apps/api/drizzle/0001_inbox_immutability.sql) | `672ea1e20024e0a74db33aa4f7c1ee83132d9e426c6ee8ac9f6b1d38cb63b935` |
| [tools/database/ingestion-01-bootstrap.sql](../tools/database/ingestion-01-bootstrap.sql) | `f045d2407612f488192cff469ef5b81ec73bb83f19d10d1ab672e6585ec8999a` |
| [tools/database/ingestion-01-runtime-grants.sql](../tools/database/ingestion-01-runtime-grants.sql) | `c637710e662fe96a21625888ca4734c1d7d498e349c038723ac2a532dff187a8` |

The same manifest pins all 19 additional metadata/schema/test/runner/configuration
inputs, including Compose, the example environment, lockfile and db:migrate/Jest
configuration. Installed Node/npm/dependency code remains the established pinned
toolchain; the manifest does not claim to hash every installed dependency file.
Any change to that reviewed package fails closed and needs an updated review.

## Negative-test scope

The integration suite deliberately attempts forbidden runtime UPDATE, DELETE,
TRUNCATE, trigger disabling, CREATE TABLE and SET ROLE operations. It first proves
that the runtime role is nonprivileged, has no role memberships, and lacks
TRUNCATE/schema CREATE/database CREATE/TEMPORARY/DELETE grants. It separately
checks that the table, enum and trigger function belong to the migration owner. Probes run in rollback-only
transactions with savepoints and must fail with the expected PostgreSQL code.
They never intentionally remove committed data. One concurrent duplicate-identity
test commits and retains a synthetic PENDING inbox row. Other fixtures roll back.
This package does not disable triggers, grant destructive runtime access, or reset
any database to make tests pass.

## Verification already executed

- Observed the new offline schema suite fail before implementation, then 4/4 pass.
- Offline generated 0000 and custom 0001 with Drizzle metadata; a second ordinary
  generation reported no schema changes. No database connection was involved.
- API typecheck and build passed after adapting Zod's enum array to Drizzle's
  required nonempty tuple without duplicating the contract values.
- Runner syntax check and its 3 guard/refusal/fingerprint tests passed, without
  invoking Docker startup, PostgreSQL, migrations or grants.
- Latest database-independent API regression: 9 suites, 127/127 passed; lint passed.
  At that offline checkpoint integration tests were unexecuted; actual approved
  PostgreSQL results below supersede that earlier limit.
- Independent database/SQL reviewer PASSED the corrected 22-file package with no
  remaining concrete static blocker. Review expanded configuration fingerprints
  and prepared catalog checks; it did not connect to PostgreSQL or run migrations.
- No dependency changes were required. The P0 November 30 integration/browser
  results remain historical and do not verify this new schema.

## Approved execution command

The following guarded command was executed after approval, including the
successful fresh-namespace rerun after the timing correction described below:

```powershell
$env:ALLOW_TEST_DATABASE_MIGRATIONS = 'reviewed'
node tools/database/verify-inbox.mjs --apply-reviewed-ingestion-01
```

The marker remains a technical guard; user authorization was received before its
application. No broader P1 migration or production authority is inferred. The full
suite must pass before task closure. P1 phase completion/PR remains separate.

## Observed execution and correction (2026-12-02)

- Original project: both migrations and role/grant package applied successfully.
  The actual inbox PostgreSQL suite passed all 26 cases, including immutable owner
  updates, uniqueness/concurrency and runtime permissions/catalog ownership.
- Full API result: 156/157 passed across 12 suites; one existing health HTTP test
  exceeded its 5-second Jest deadline. Its dependency probe is itself bounded up
  to 6 seconds, in addition to Nest startup and shutdown. This was not recorded as
  a full-suite pass.
- Corrected only that integration file's test budget to 15 seconds; assertions and
  application behavior are unchanged. Typecheck/lint and 3 runner guard tests pass.
- Fresh owned rerun retains the original data/volume. All four SQL fingerprints
  were compared and remain identical. The updated 23-input manifest additionally
  binds the changed health test. Independent static correction review PASSED.
- Ruling: the approved synthetic integration verification includes a fresh local
  rerun for this bounded test fix, preserving the first namespace instead of
  resetting/reusing its credentials or data. No SQL, privilege or domain expansion.
- Final rerun: 12/12 suites, 157/157 tests passed, zero skips, observed exit 0.
  This includes all 26 new inbox PostgreSQL cases. The runner reported verified
  project ledgersentinel-p1-inbox-20261202-rerun and stopped its PostgreSQL service.
  Both original and rerun containers/volumes are retained; neither was reset.
- INGESTION-01 is VERIFIED. No ledger tables, later migration application or full
  P1 feature/browser completion is claimed. The next task is LEDGER-01.1.
