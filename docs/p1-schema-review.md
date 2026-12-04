# P1 schema review and approval package

**Date:** 2026-12-01.
**Status:** Schema review complete; independent static design audit PASSED.
**Approval:** User approved this schema in reply to the concrete review request
and instructed implementation. Migration execution remains separately gated.
**Baseline:** [architecture sections 5-6](architecture.md#5-postgresql-and-drizzle-database-design),
[P1 delivery phase](phases.md#5-p1--inspect-and-reverse-a-synthetic-payment),
[execution gates](execution.md#1-baseline-corrections-and-execution-gates), and
existing `@project/contracts` schemas. Existing behavior is preserved.

## 1. Scope and table justification

PostgreSQL 16.15 with Drizzle ORM 0.45.4, Drizzle Kit 0.31.11 and pg 8.23.1.
No dependency upgrade or additional infrastructure is proposed.

| Ownership | P1 tables | Independent justification |
| --- | --- | --- |
| Ingestion, 1/3 budget | webhook_events | Durable accepted identity/content and independently changing processing outcome |
| Ledger, 3/3 budget | accounts | Fixed financial account identities and per-account inspection |
| Ledger, included above | journal_entries | Independently identified immutable payment/reversal aggregate |
| Ledger, included above | postings | Relational account history and exact engine-enforced financial membership |
| Reconciliation, 2/3 budget later | invoices, reconciliation_links | Reserved for P3; invoice projection and independently growing approval history |

Four application tables in P1; six in the complete MVP. The two fixed postings
remain relational despite their bounded cardinality: account foreign keys and
engine-enforced sums/membership justify the existing design. No users, tenants,
locks, attempts, audit-detail, metadata or session micro-tables are introduced.
Drizzle's own migration bookkeeping is tooling metadata, not a new product entity.

PostgreSQL owns durable financial records and accepted-work state. Redis/BullMQ
will supply delivery infrastructure in P2; neither is started or required by this
review. There is no blob store or document-processing tier.

```mermaid
erDiagram
    WEBHOOK_EVENTS ||--o| JOURNAL_ENTRIES : produces_payment
    JOURNAL_ENTRIES ||--|{ POSTINGS : contains_exactly_two
    ACCOUNTS ||--o{ POSTINGS : receives
    JOURNAL_ENTRIES o|--o| JOURNAL_ENTRIES : reverses_once
```

The producing-event relation is zero-or-one payment per event. Later duplicate
settlement deliveries may resolve to that payment without becoming its producing
source event. Do not add an inbox outcome FK as an incidental schema change.

## 2. Common column and boundary rules

- `id`: non-null UUID primary key with database random default. Only controlled
  fixtures may supply stable identifiers.
- `created_at`: non-null timestamptz, default transaction time. Immutable financial
  records have no `updated_at`; the inbox does.
- Money: unconstrained-typmod `numeric`, finite only, scale at most two and absolute
  magnitude at most `9999999999999999.99`. Journal magnitude is strictly positive;
  a posting is signed and nonzero. Reject NaN, infinities, excessive scale and
  excessive magnitude. Do not cast through `numeric(18,2)` before checking.
- Preserve existing decimal-string transport schemas and canonical two-decimal
  output. Use bigint cents internally and string numeric decoding, never JS number.
- `currency`: required varchar(3), default USD, checked equal to USD.
- Required text is bounded, trimmed and nonblank; optional evidence is null when
  absent, otherwise bounded/trimmed/nonblank. Identity/reference comparisons remain
  case-sensitive. Preserve the current shared-contract validation rules.
- Instants must be finite and map to the existing UTC ISO contract. Do not silently
  lose timestamp precision in pg/Drizzle/JavaScript conversion; see section 8.
- All foreign keys use ON DELETE RESTRICT and immutable identifier references.
  No cascading deletion or generic update/delete repository operations.

PostgreSQL rounds values when a declared numeric scale requires it. An
unconstrained numeric column plus explicit checks preserves the opportunity to
reject excess precision. [PostgreSQL 16 numeric types](https://www.postgresql.org/docs/16/datatype-numeric.html)

## 3. P1 column specification

### webhook_events -- implement first in INGESTION-01

| Column | Type / nullability | Default and constraint |
| --- | --- | --- |
| id | uuid, required | Primary key/random UUID |
| provider | varchar(32), required | simulator only |
| provider_event_id | varchar(255), required | Trimmed nonblank delivery identity |
| event_type | varchar(64), required | Trimmed nonblank; preserve unknown event names for later IGNORED handling |
| payload | jsonb, required | Object containing the bounded normalized accepted SimulatorEvent; no signatures/secrets |
| payload_hash | varchar(64), required | Canonical business-content SHA-256, lowercase 64-character hex |
| status | ingestion_status, required | PENDING; enum PENDING/COMPLETED/IGNORED/FAILED |
| attempt_count | integer, required | 0; nonnegative |
| processing_version | bigint, required | 0; nonnegative; never map through an unsafe JS number |
| next_attempt_at | timestamptz, required | Transaction time |
| last_error_code | varchar(64), nullable | Null; safe machine-readable outcome code |
| processed_at | timestamptz, nullable | Null; terminal timestamp when applicable |
| created_at, updated_at | timestamptz, required | Transaction time; processing updates maintain updated_at |

Immutable: id, provider, provider_event_id, event_type, payload, payload_hash,
created_at. Explicit mutable allowlist: status, attempt_count, processing_version,
next_attempt_at, last_error_code, processed_at, updated_at. Enforce old/new immutable
field equality in an engine trigger as well as restricting runtime update grants.
Full payload semantic validation uses a named existing-contract-derived accepted
schema before persistence; a JSON object check alone is not semantic validation.
Exact transition/retry rules belong to P2, not a speculative P1 state machine.

### accounts -- LEDGER-01.1

| Column | Type / nullability | Default and constraint |
| --- | --- | --- |
| id | uuid, required | Primary key/random UUID |
| code | varchar(64), required | Unique; BANK_USD or UNAPPLIED_RECEIPTS_USD |
| name | varchar(255), required | Trimmed nonblank controlled label |
| type | account_type, required | BANK_USD maps to ASSET; UNAPPLIED_RECEIPTS_USD maps to LIABILITY |
| currency | varchar(3), required | USD |
| created_at | timestamptz, required | Transaction time |

The controlled initializer establishes exactly those two accounts before financial
writes. Unique restricted codes allow at most two; normal row checks cannot prove
their existence during empty-table bootstrap. Runtime gets read access only.

### journal_entries -- LEDGER-01.1

| Column | Type / nullability | Default and constraint |
| --- | --- | --- |
| id | uuid, required | Primary key/random UUID |
| kind | journal_kind, required | PAYMENT or REVERSAL |
| source_event_id | uuid, nullable | FK webhook_events.id; required for PAYMENT, forbidden for REVERSAL |
| external_payment_id | varchar(255), nullable | Trimmed nonblank settlement identity for PAYMENT; null for REVERSAL |
| reversal_of_id | uuid, nullable | Self FK; required for REVERSAL, forbidden for PAYMENT |
| amount | numeric, required | Positive finite exact money under common checks |
| currency | varchar(3), required | USD |
| payment_reference | varchar(255), nullable | Optional trimmed evidence |
| payer_name | varchar(255), nullable | Optional trimmed display evidence |
| settled_at | timestamptz, required | Provider settlement time; reversal retains original settlement time |
| reversal_reason | varchar(1000), nullable | Trimmed nonblank for REVERSAL, null for PAYMENT |
| actor_id | varchar(64), required | Trusted simulator or demo-operator; never body-supplied |
| created_at | timestamptz, required | Actual transaction creation time |

Row checks enforce kind-specific nullability and non-self reversal. Deferred
validation requires the reversal target to be a PAYMENT with equal amount/currency
and the exact inverse postings. Original evidence remains immutable. Delivery
identity and settlement identity remain separate; detailed duplicate comparison
includes payment ID, amount, currency, reference, payer name and settlement time,
as specified by architecture section 6.2.

### postings -- LEDGER-01.2

| Column | Type / nullability | Default and constraint |
| --- | --- | --- |
| id | uuid, required | Primary key/random UUID |
| journal_entry_id | uuid, required | FK journal_entries.id |
| account_id | uuid, required | FK accounts.id |
| amount | numeric, required | Nonzero finite signed exact money |
| created_at | timestamptz, required | Transaction time |

## 4. Exact index plan

| Table | Supporting indexes beyond the UUID primary key |
| --- | --- |
| webhook_events | Unique (provider, provider_event_id); (status, next_attempt_at, created_at, id); (created_at, id) |
| accounts | Unique code; (created_at, id) |
| journal_entries | Unique non-null source_event_id; unique non-null external_payment_id for PAYMENT; unique non-null reversal_of_id; (created_at, id); (kind, created_at, id); (currency, amount, settled_at, id) |
| postings | Unique (journal_entry_id, account_id); (account_id, created_at, id); (created_at, id) |

The unique source/reversal indexes cover both journal FKs. The leading journal
column of the posting pair index covers its parent FK; account history covers its
account FK. Do not duplicate those indexes. No current query justifies JSON GIN.
All read repositories remain bounded and paginated.

## 5. Financial invariants and transaction boundary

Reviewed custom constraint triggers must be AFTER ROW, DEFERRABLE INITIALLY
DEFERRED, activated by both journal-header INSERT and posting INSERT. They inspect
the final transaction state, not a partial header/posting construction sequence:

1. Every inserted journal has exactly two distinct permitted account postings.
2. PAYMENT has BANK_USD +header amount and UNAPPLIED_RECEIPTS_USD -header amount.
3. Exact posting sum is zero, and each amount/sign/account agrees with the header.
4. REVERSAL references an existing PAYMENT, has equal magnitude/currency, retains
   original settlement time, and negates each original posting on the same account.
5. Unique reversal target allows only one reversal. Reversal-of-reversal is rejected.

Header trigger coverage rejects empty journals. Permanent pair uniqueness and
count/mapping validation reject a later third posting or a second balanced pair.
Journal/posting UPDATE and DELETE are blocked with engine triggers and runtime
privileges. Do not disable protections for fixtures or tests.

PostgreSQL supports deferred constraint triggers on AFTER ROW events. These are
custom reviewed migrations; schema generation alone does not prove them.
[PostgreSQL 16 CREATE TRIGGER](https://www.postgresql.org/docs/16/sql-createtrigger.html)

Services consume semantic repository/unit-of-work ports via Symbol injection.
Only database infrastructure uses ORM transaction handles. Financial writes and
full reversal use SERIALIZABLE, at most three whole-transaction attempts for
serialization/deadlock failures, and no network calls inside the transaction.
Lock the original payment first; preserve this order for P3 invoice coordination.
[PostgreSQL 16 transaction isolation](https://www.postgresql.org/docs/16/transaction-iso.html)

P1's controlled fixture creates accepted work, payment/header/postings and its
completed inbox outcome consistently through that unit of work. Same-reason
reversal recovers the existing result; a different reason conflicts. P1 only
claims unmatched-payment reversal. Queue processing remains P2.

## 6. Proposed runtime and migration authority

Use separate migrator/owner and runtime login roles in the owned test database;
proposed names are ledgersentinel_migrator and ledgersentinel_runtime. The current
Compose ledger_test initializer is a bootstrap superuser, never the app runtime.
Different URL usernames do not prove privilege separation.

| Principal | Reviewed allowance | Must not have |
| --- | --- | --- |
| Runtime | CONNECT/schema USAGE; SELECT all four P1 tables; INSERT inbox/journals/postings; column UPDATE on inbox mutable allowlist | Account writes; journal/posting UPDATE/DELETE; inbox DELETE; TRUNCATE; CREATE/DDL; ownership; trigger disabling; privileged role membership/SET ROLE |
| Migrator/owner | Controlled DDL/migrations and two-account initialization | Runtime configuration exposure or public application endpoint |
| Owned bootstrap | Explicitly reviewed local role/database initialization | Shared/production target, resets or data deletion |

Review inherited, PUBLIC and default grants; database/schema CREATE and TEMPORARY
permissions; ownership; role memberships; and function execution permissions.
Use invoker-rights trigger functions when sufficient. Any security-definer function
requires a secured search_path and narrowly reviewed execution grants. Runtime
must neither own objects nor inherit/set-role to their owner. Validate privileges
using actual runtime connections and catalog inspection, not configuration alone.
[PostgreSQL 16 privileges](https://www.postgresql.org/docs/16/ddl-priv.html)

## 7. Authorized-work sequence and required evidence

1. User reviews this design and explicitly approves schema implementation.
2. INGESTION-01 defines the inbox schema/export and generates offline artifacts;
   review its SQL and custom immutability protection. Do not mark it verified yet.
3. LEDGER-01.1-01.3 add account/header/posting artifacts and all immutable/deferred
   protections in dependency order. Preserve Drizzle's migration journal/snapshots.
4. Prepare exact SQL, role/grant/initializer package and a named disposable target
   for the separate migration-execution approval. Partial schema slices may be
   verified in owned environments only when explicitly authorized; no fixture or
   runtime financial write before the complete ledger protection set is installed.
5. After that approval, apply only the reviewed package to its owned loopback test
   database and execute the tests below using separate runtime/migration roles.
6. Continue repositories/backend, controlled fixtures, ledger UI and the real P1
   browser gate in the existing phase order. Do not build every backend domain first.

The existing migration guard requires loopback port 55432, database
ledgersentinel_test, distinct users on the same target, and
ALLOW_TEST_DATABASE_MIGRATIONS=reviewed. It is a guard, not human authorization.
No generated SQL, credential values or environment changes exist from this review.

| Owning task | Planned verification after its prerequisites/authorization |
| --- | --- |
| INGESTION-01 | npm --prefix apps/api run db:generate; inbox-schema.int.spec.ts: duplicate identity, immutable payload/identity/hash, counters/version |
| LEDGER-01.1 | journal-schema.int.spec.ts: kind/identity/precision/special-value/foreign-key failures |
| LEDGER-01.2 | ledger-immutability.int.spec.ts: actual runtime UPDATE/DELETE/TRUNCATE/DDL/trigger-disable/account-write rejection; ownership inspection |
| LEDGER-01.3 | ledger-balance.int.spec.ts and ledger-reversal-invariant.int.spec.ts: empty/one/wrong/extra/imbalanced postings, exact inverse, reversal-of-reversal and concurrent uniqueness |
| Feature closure | Required backend build/type/lint/full tests, controlled fixture rerun, ledger frontend checks, real browser -> BFF -> API -> PostgreSQL gate |

Every invalid transaction must leave no partial financial result. These are future
checks, not executed or passed results. Static review cannot verify engine behavior.

## 8. Review qualifications and evolution

- Preserve nullable processed_at/last_error_code until P2 defines each terminal
  convention. Do not invent a P1 transition matrix or permanent processing lease.
- The named canonical-payload/hash helper must resolve normalized money, omitted
  versus null evidence and timestamp comparison before ingestion identity behavior
  is implemented. P1 fixtures must reuse it rather than introduce another hash.
- PostgreSQL stores microsecond timestamp precision, while ordinary JS Date mapping
  can lose finer precision. Shared ISO contracts do not establish a new precision
  limit. [PostgreSQL 16 date/time types](https://www.postgresql.org/docs/16/datatype-datetime.html)
  documents the database resolution. Require round-trip/duplicate-identity tests and an explicit mapping decision
  before that behavior; this review does not silently narrow accepted wire input.
- Follow architecture section 6.2's detailed duplicate comparison including payer
  name; section 5.5's shorter list is not permission to omit that field.
- P3 adds only the reserved invoices/reconciliation_links tables and coordinated
  reversal checks on invoice changes, link insertion and reversal insertion before
  matching is exposed. Preserve existing immutable financial identities and history.
- Generic toolkit updated_at/CRUD/cascade examples yield to this MVP's immutable
  records, semantic operations, ON DELETE RESTRICT and six-table budget.

## 9. Approval and review record

- Architect: completed a read-only review of existing proposal/config/contracts.
- Independent database verifier: PASSED static design audit on 2026-12-01; no
  blockers after correcting an encoding-obscured negative posting sign. Checked
  four-table scope, columns, indexes/FKs, exact money, immutable/deferred financial
  checks, privilege split, migration gates and P2/P3 deferrals. No SQL/runtime
  verification performed.
- User schema approval: received; implementation authorized.
- INGESTION-01 SQL generation and independent static review: complete.
- INGESTION-01 execution authorization received; actual database verification
  passed on 2026-12-02 (157/157 full API tests). Later migration packages remain gated.

INGESTION-01 is implemented and runtime VERIFIED after its separate execution
approval. See [migration execution review](ingestion-01-migration-review.md) for
exact SQL, roles, fingerprints, retained targets and final 157/157 API evidence.
Later ledger migration application still requires review and execution authority.

- LEDGER-01.1 implementation, generated 0002 SQL and independent static review:
  complete on 2026-12-02. Typecheck/lint/build and 130 unit tests pass; engine
  verification and separate migration execution authority remain pending in the
  [concrete review package](ledger-01.1-migration-review.md). No new schema approval
  is needed for this already approved slice.

LEDGER-01.1 execution follow-up: user approval received for the concrete review
package; guarded runner applied it to the fresh owned local target. Full API
verification passed 209/209 tests across 14 suites (49 new journal engine cases),
zero skips, exit 0, 13.352s. Target stopped and retained. Later migrations remain
gated; next task LEDGER-01.2. This is no P1 completion claim.

LEDGER-01.2 offline follow-up: approved postings schema and immutable journal/posting
UPDATE/DELETE migration generated/reviewed; runtime remains read-only. Typecheck,
lint, build and 132/132 unit tests pass; nine packet guards pass without startup.
Independent database verifier passed static review. New 36-input
[execution package](ledger-01.2-migration-review.md) is ready; execution approval
and actual engine/full PostgreSQL verification remain pending. No new dependencies,
resets or production changes. Ledger completeness/reversal invariants remain LEDGER-01.3.

LEDGER-01.2 execution follow-up: user approval received for its exact reviewed
package. Guarded runner applied it to the named fresh owned target; 16 suites,
228/228 tests passed, zero skips, 12.604s, exit 0. Target stopped/retained;
LEDGER-01.2 is VERIFIED. Next LEDGER-01.3; later SQL execution remains gated.

LEDGER-01.3 offline follow-up: custom deferred header/posting INSERT constraints
and inverse-reversal validator generated/reviewed. Typecheck/lint/build, 132 unit
tests and 12 packet guards passed after one unused test import was corrected.
Independent database verifier passed static review. New
[42-input execution package](ledger-01.3-migration-review.md) awaits separate Gate C
execution approval and actual engine/full PostgreSQL tests. No new dependencies,
runtime financial writes, seeds, resets or production changes. Valid rollback
probes are not successful durable-commit or concurrency evidence.

LEDGER-01.3 execution follow-up (2026-12-03): user approved the concrete package.
The guarded runner applied all reviewed SQL on its fresh owned target; full API
passed 251/251 tests across 18 suites, zero skips, 51.355s, exit 0. Includes 23 new
deferred balance/reversal tests and actual invalid-COMMIT atomic absence proof.
Target stopped/retained; no reset or production work. LEDGER-01.3 is VERIFIED;
next LEDGER-02.1. Successful durable financial commits/concurrency remain later
operation evidence; runtime financial tables are still read-only.

LEDGER-02.1 verification (2026-12-03): read repositories/Symbol bindings complete;
all 11 SQL/bootstrap/grant digests identical to approved 01.3 package. Fresh owned
routine verification passed 269/269 API tests across 20 suites,zero skips, 85.648s,
exit 0; target stopped/retained. Unit 144/144; contracts 141/141; API/contract type,
lint and builds, 3 compiled export tests and both Next consumer builds passed.
Balance-only exact aggregate output correction preserves individual money limits;
see [decision and qualified evidence](ledger-02.1-verification.md). No new tables,
SQL,grants,financial writes,dependencies,resets or production changes. Independent
database and contract reviews passed. Next LEDGER-02.2; P1 remains incomplete.

LEDGER-02.2 offline follow-up (2026-12-03): atomic settlement/reversal capability
implemented, full M2/M3 token unbound. Typecheck/lint/build and 156 unit tests pass;
new runtime UOW tests unexecuted. A narrow owner lock helper avoids granting journal
UPDATE for SELECT FOR UPDATE. New 0006/INSERT/EXECUTE grants, retained valid test
fixture scope and explicit proposed rejection of nonzero sub-microsecond input
precision require approval in the [68-input execution package](ledger-02.2-migration-review.md).
Shared wire validation remains unchanged; precision proposal is not approved yet.
Security review passed; DB review requested the ingestion contract fingerprint
(added) and explicit precision resolution (pending). No new SQL/service/privilege
execution, new dependencies, reset or production work. P1 remains incomplete.

Precision/execution decision approved2026-12-04 in reply to the concrete02.2
request: financial settlement pads representable microseconds, permits extra zero
fractional digits, and rejects nonzero finer precision without rounding. Shared
wire validation remains unchanged; future acceptance/processing must preserve the
explicit financial representability distinction. No JS Date truncation.

LEDGER-02.2 final verification:281 baseline plus14 actual runtime UOW tests passed
(295 total,22 suites),zero skips,exit0 on fresh retained rerun2. Original and first
rerun failures/diagnostic correction are recorded honestly in the execution review.
All 13 SQL/bootstrap/grant digests and financial assertions stayed unchanged;
new bounded read-only readiness/safe diagnostics have6 passing guard tests.
Durable runtime writes/races/rollback/COMMIT and lock-helper ACL now have actual
engine evidence. All owned services stopped; volumes/valid records retained.

LEDGER-03.1 verified 2026-12-04: trusted application settlement use case and pure
fixed USD mapping; canonical normalizer extracted unchanged, infrastructure
compatibility export retained. Focused 26/type/lint/API build passed; PostgreSQL
307/307 baseline plus 15/15 runtime cases passed (322 total,23 suites),zero skips,
exit0; includes actual application DI/commit/replay. All 27 guard tests passed.
Same 13 SQL/bootstrap/grant hashes. Docker default subnet exhaustion resolved
using fingerprinted isolated project-only /28 override after read-only allocation
checks; base Compose/loopback port unchanged, no prior resources deleted or reset.
Final owned target stopped; valid records/volume/network retained. Details in
[verification record](ledger-03.1-verification.md). No new dependencies, grants,
SQL, public endpoint, UI, production work or P1 completion. Next LEDGER-03.2.
