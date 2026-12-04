# LedgerSentinel Implementation Plan

> **For agentic workers:** Use `superpowers:executing-plans` for task-by-task work, or `superpowers:subagent-driven-development` only if selected. Read the current session handoff for actual task status, user authority and separate database gates. Historical results are not fresh verification.

**Goal:** Deliver the local, synthetic-data LedgerSentinel portfolio MVP without expanding its financial or security scope.  
**Architecture:** One Next.js app consumes allowlisted NestJS HTTP endpoints. A NestJS modular monolith owns PostgreSQL through repositories; Redis/BullMQ delivers work recoverable from a durable PostgreSQL inbox. Financial writes and reconciliation actions preserve exact money, immutable history, and transactional consistency.  
**Tech stack:** TypeScript, NestJS, PostgreSQL, Drizzle, Redis/BullMQ, Next.js, shared Zod contracts, shadcn UI, TanStack Query, React Hook Form, Jest, Vitest, and Playwright.  
**Spec:** [product.md](product.md) and [architecture.md](architecture.md). Read both before executing any task.  
**Delivery order:** [phases.md](phases.md) defines P0–P4 vertical phases across database, backend and frontend. Follow its phase order rather than implementing every backend section before frontend sections. Task headings below retain their existing module grouping.

**Status:** P0 is COMPLETE and merged into `development` through
[PR #1](https://github.com/Muhammad-Taha-Hussain056/LedgerSentinal/pull/1).
Code commit `593c12b` was merged as `399a167`; the local integration tree was
verified identical to the tested phase tree. The prior uncommitted authentication
completion was preserved and delivered. The user resumed P1 on 2026-12-01.
Its schema is approved and INGESTION-01 is implemented/checked offline. Migration
execution was approved and INGESTION-01 is VERIFIED: final full API run passed
157/157 tests across 12 suites and was merged through PR #3. P1 remains incomplete;
LEDGER-01.1 is now VERIFIED after approved migration execution and a full
209/209 PostgreSQL-backed API run. LEDGER-01.2 is now VERIFIED after approved
execution and a full 228/228 PostgreSQL-backed API run. LEDGER-01.3 is now
VERIFIED after approved execution and a full 251/251 PostgreSQL-backed API run.
LEDGER-02.1 is now VERIFIED: 269/269 PostgreSQL-backed API tests, 141 shared
contract tests and API/Next compiled-consumer builds pass. LEDGER-02.2 is
VERIFIED after approved SQL/grants/precision execution:281 baseline tests plus 14
real runtime UOW tests passed (295 total). LEDGER-03.1 is also VERIFIED:
307 baseline plus 15 runtime tests passed (322 total). LEDGER-03.2 is next.

## Current session handoff - 2026-12-04

- **Git and preservation:** On `phase/p1-ledger-accounts-journals`, target
  development. Verified UOW checkpoint `8c3fd65` was committed/pushed after all
  checks. New 03.1 changes form the next reviewed verified checkpoint. No unrelated
  tracked/untracked changes discarded or blindly staged. P1 remains incomplete;
  no phase PR/merge or P2 start.
- **LEDGER-02.2 VERIFIED:** User explicitly continued in reply to new lock SQL/
  INSERT-grant and precision request on December 4. Approved financial mapping
  rejects nonzero sub-microsecond precision rather than rounding; shared wire
  validation unchanged. Final actual 281 baseline+14 UOW tests passed (295 total,
  22 suites),zero skips,exit0. Durable commits, concurrent settlement/reversal,
  replay, ACL and actual rollback/COMMIT evidence passed. Earlier host-interrupted
  health timeout and setup failure remain honest failed history in the reviewed
  document below. All three owned UOW targets stopped/retained; no reset/delete.
- **Current task: LEDGER-03.1 - VERIFIED.** New injectable PostSettledPayment
  application use case validates strict source UUID+settled command, canonical
  evidence and positive exact USD, then delegates exactly once to the P1 atomic
  capability. Preserves created/existing result identity and typed failures; no
  application retry or precommit success events. Arbitrary posting arrays rejected.
- **Shared pure policy:** New domain/money.ts supplies fixed named bank debit/
  unapplied-receipts credit using shared bigint cents. UOW consumes the SAME helper
  instead of duplicated arithmetic. Existing canonical settlement function moved
  unchanged to domain/settlement.ts except its relative error import; infrastructure
  compatibility exports preserve callers. No change to source/duplicate comparison,
  transactions, reversal logic, SQL/grants or approved precision. Reuses existing
  LedgerOperationError rather than adding duplicate exception boilerplate.
  No production module wiring yet (LEDGER-04.3), HTTP/auth/UI/queue/M2/M3 changes.
- **Actual checks (all final exit0):**

  | Check | Observed result |
  | --- | --- |
  | Initial post-settled-payment.spec.ts | Missing domain/money module failure before implementation; not a pass |
  | Focused application tests | 26/26 pass: exact 0.10/0.20/max, normalization, invalid amount/currency/identity/shape/precision, replay and typed errors; real Nest test DI with mocked port |
  | API typecheck/lint/build | Passed; final integration edit type/lint passed; build includes compiled contracts consumer |
  | Runner syntax/historical+current guard tests | 27/27 pass; new 73-input manifest checked |
  | Final PostgreSQL baseline | 22 suites,307/307 passed,zero skips,28.25s,exit0 |
  | Final runtime UOW/application stage | 1 suite,15/15 passed,zero skips,5.533s,exit0 |

  Combined 23 suites322 tests; each planned suite executed. New real-runtime
  application case uses Test module provider + actual capability, commits 0.20,
  replays unchanged, and verifies COMPLETED counters/exact opposite legs.
- **Verification package:** [ledger-03.1-verification.md](ledger-03.1-verification.md),
  runner `verify-post-settled-payment.mjs`,73-input UTF-8 LF SHA-256 manifest.
  All 13 SQL/bootstrap/grant hashes were IDENTICAL to approved 02.2. Fresh owned
  project `ledgersentinel-p1-settlement-usecase-20261204`, loopback55432/test DB,
  separate private roles/process-only random passwords, bounded read-only readiness,
  fixed safe diagnostics and staged baseline/UOW suite. Final owned PostgreSQL
  stopped; valid committed test records and volume/network retained.
- **Resolved network blocker:** Initial start failed before PG/SQL/Jest because
  Docker default subnet pools were fully allocated. Read-only Docker subnet/host
  route inspection found non-overlapping 10.250.0.0/28. Fingerprinted task-only
  `tools/database/ledger-03.1-network.json` changes ONLY project default bridge
  IPAM; base Compose/services unchanged. Merged config verified 127.0.0.1:55432 and
  empty target resources before retry. No pruning, daemon settings, external
  network or deletion of prior resources. Static DB review passed extraction and
  isolated network scope; reviewer performed no DB/tests. One broad inventory
  approval review timed out; narrower read-only commands succeeded. No unresolved
  auto-review blocker or bypass. Future fresh stacks need a reviewed non-overlapping
  subnet while retained networks occupy default pools; do not prune automatically.
- **Final audit:** All 73 fingerprints, 13 unchanged SQL/grant hashes, local review
  links and exact moved normalizer text checked. `git diff --check` passed.
- **Scope limits:** No new migration/grants, production/reset/deployment, public
  financial endpoint or BFF/API/browser journey. No new schema approval requested;
  this was same approved SQL/fixture-class routine regression. No live invoice
  coordination. P1 vertical delivery remains incomplete.
- **Exact next action:** LEDGER-03.2 ReversePayment application use case using
  existing typed errors, trusted actor input and LedgerUnitOfWork capability.
  Preserve exact full reversal, same-reason replay/different-reason conflict and
  original-first locking in UOW; no P3 invoice schema. Then read use cases/API/UI
  and browser journey within P1 before starting P2. Preserve all retained targets.

## Historical P1 UOW handoff - 2026-12-04

- **Git and authority:** On `phase/p1-ledger-accounts-journals`, clean pushed HEAD
  `83723c8` before this task. All new LEDGER-02.2 tracked/untracked work is preserved
  preserved for the verified checkpoint; no unrelated edits discarded/staged. Target remains development;
  P1 is incomplete, with no phase PR/merge. User authorized continuing development;
  the user then continued in reply to the exact package/precision request on
  December 4. Execution authority AND the explicit microsecond mapping decision
  were received; no production/reset authority is inferred.
- **Completed task: LEDGER-02.2 - VERIFIED.**
  `database/repositories/financial-unit-of-work.ts` owns atomic settlement+inbox
  completion and reversal using SERIALIZABLE read/write transactions. Three TOTAL
  attempts include named identity recovery as well as 40001/40P01 whole-transaction
  retries; ambiguous connectivity errors are not automatically replayed. Errors
  expose typed safe domain codes with no PG diagnostics. HTTP problem mapping is
  later application/API work; no endpoint or authentication behavior changed.
- **Boundary:** New LEDGER_UNIT_OF_WORK Symbol provides only implemented P1
  settlement/reversal methods. Full FINANCIAL_UNIT_OF_WORK remains unbound until
  M2/M3 capabilities exist; no approveMatch/processAcceptedEvent stubs or future
  schemas. Internal reversal result adds created for later 201/200 handling without
  changing public ReversalResult fields. Domain ports contain no ORM handles.
- **Atomic semantics:** Lock accepted inbox; verify authoritative immutable source/
  provider/event and every canonical financial field including payer/reference/
  exact instant. Insert payment and two exact legs plus COMPLETED/attempt/version/
  timestamps together; identical terminal replay changes no counters. Duplicate
  settlement under another delivery ID reloads and compares evidence. Reversal
  locks original journal FIRST, requires PAYMENT, preserves all original evidence,
  returns same-reason replay or conflicts on changed reason, inserts exact inverse;
  invoice fields null in P1. General worker due/retry/ignored behavior stays P2.
- **Narrow lock solution:** PostgreSQL locking SELECT requires UPDATE privilege.
  Runtime journal UPDATE remains denied. New custom 0006 creates owner-executed
  `public.lock_journal_for_reversal(uuid)` returning boolean, fixed qualified
  journal row lock only, SECURITY DEFINER, pg_catalog search path, no DML/dynamic
  SQL, PUBLIC execution revoked. New reviewed grants permit runtime SELECT+INSERT
  on journals/postings and EXECUTE only on that helper; account writes/financial
  UPDATE/DELETE/TRUNCATE/DDL/owner membership remain denied. No new tables.
- **Approved precision decision (2026-12-04):** Shared ISO input accepts finer fractions than PG
  microseconds. Prepared canonical mapping permits extra zero digits (same exact
  instant) but rejects nonzero sub-microsecond precision instead of rounding.
  User approved this explicit mapping in reply to the concrete execution request.
  Shared wire validation remains unchanged; the financial operation rejects
  unrepresentable instants instead of silently rounding. No JS Date truncation.
- **Concrete package:** [ledger-02.2-migration-review.md](ledger-02.2-migration-review.md),
  runner `tools/database/verify-financial-unit-of-work.mjs`,68-input manifest,
  new 0006/metadata and `ledger-02.2-runtime-grants.sql`. Exact new owned target
  `ledgersentinel-p1-ledger-uow-20261203`, loopback 55432/ledgersentinel_test,
  separate private roles, random process-only passwords, stop-only/retain-volume
  cleanup. Verify hashes before startup; refuse existing owned namespace.
  First run baseline suites excluding only new UOW integration file, then execute
  that file explicitly. Its reviewed test-only initializer commits two fixed
  accounts AFTER rollback/empty-store cases; UOW tests retain valid committed
  synthetic financial evidence. Invalid/failed cases must roll back without
  disabling triggers or deleting records. No new SQL/service execution this turn.
- **Actual runtime evidence:** `financial-unit-of-work.int.spec.ts` covers actual
  runtime Nest binding, durable atomic completion/counters/legs, replay, distinct
  identical deliveries, conflicts by each mutable business field, caller/source
  mismatch, concurrent settlement/reversal, original preservation, same/different
  reasons, reversal-of-reversal, helper owner/search_path/PUBLIC ACL/direct lock
  denial. Test-only transaction wrappers delegate to real transactions and inject
  faults after callback writes or force deferred COMMIT failure; no production
  fault hooks. All 14 cases passed on the final rerun, establishing the actual
  runtime/concurrency/rollback/privilege evidence listed below.
- **Observed checks:** Initial financial-transaction.spec.ts failed on missing
  modules; implemented focused suite passed 12/12. Initial typecheck found strict
  optional-property/currency widening errors and initial lint found unsafe Jest
  mocks; corrected, not counted as passing runs. Final API typecheck/lint/build
  passed. Unit suite: 13 suites,156/156 passed, zero skips, 131.405s,exit 0. Runner
  syntax and 18 historical/current guards passed without startup; repeat generation
  reported no schema changes. New migration/grants/UOW checks then passed on
  the final actual run recorded below.
- **Reviews:** Database architect plan retained existing schema and identified
  row-lock privilege conflict. Independent database verifier found no other SQL/
  transaction blocker; requested direct ingestion contract fingerprint (now 68
  inputs) and explicit precision decision (now approved). Security
  reviewer APPROVED static helper/ACL/input/secret surface. Neither ran DB/tests.
- **Execution history (2026-12-04):** Original approved SQL/grants applied on
  `ledgersentinel-p1-ledger-uow-20261203`. Tool runtime restarted during tests;
  gateway/health files took1239.793s/1208.951s. Baseline280/281 passed; existing
  direct health test hit5s deadline. Exit1,total2490.966s; UOW stage not invoked.
  Target stopped/retained. First fresh rerun `...uow-20261204-rerun` stopped before
  Jest; read-only catalog inspection proved zero committed bootstrap roles/tables.
  It too is stopped/retained; no reset. Exact error of that first setup failure
  was hidden by the old runner's generic message and is not claimed as proven.
- **Runner correction:** Fixed stage/validated-code diagnostics expose no SQL or
  secrets. At most5 read-only SELECT1 readiness probes before BEGIN, retrying only
  known transient connection/startup errors; no auth/SQL/write replay. Admin
  connect3s/statement3s/query3.5s deadlines bound those probes. New tests prove
  safe diagnostics, retry/exhaustion and nonretryable stops. Static DB review
  approved scope after requesting query deadline (added). All 13 SQL/bootstrap/
  grant digests and application/assertion sources remained unchanged.
- **Final actual execution:** Fresh `ledgersentinel-p1-ledger-uow-20261204-rerun2`:
  baseline 21 suites281/281,zero skips,45.656s,exit0; then UOW 1 suite,14/14,
  zero skips,10.212s,exit0. Combined 22 suites295 tests; each planned suite ran.
  Earlier failing health test passed unchanged. Actual runtime atomic completion,
  replay/identity/microsecond conflicts, concurrent delivery/reversal races,
  original preservation, lock ACL, real rollback retries/exhaustion and deferred
  COMMIT failure all passed. Fixed two-account initializer and valid UOW commits
  are retained. Runner stopped owned PostgreSQL. All three targets retained;
  no deletion/reset/production/deployment. Original manifests archived under
  ignored `.superpowers/ledger-02.2-{first-run,rerun1}-review.json`.
- **Final audit:** All 68 fingerprints, seven-migration journal/snapshot lineage
  and review links passed; final runner syntax and 21/21 guards passed after
  readiness/diagnostic coverage was added. Fresh typecheck/lint/build passed.
  `git diff --check` passed. SQL/grant/precision authority and actual results are
  recorded above; later packages remain separately gated.
- **Exact next action:** LEDGER-03.1 PostSettledPayment application use case and
  shared pure fixed USD mapping. Reuse existing typed errors/capability; no HTTP,
  future M2/M3 methods or schema changes. Backend architect supplied a read-only
  bounded plan. Keep new migration/grant authority separate from routine reruns
  of unchanged approved SQL; preserve the P1 vertical flow and retained targets.

## Historical P1 read-repository handoff - 2026-12-03

- **Authority and Git:** User continued in reply to exact LEDGER-01.3 execution
  request; its scoped migration authority was received and used. All P1 schema
  design is already approved. Git target remains development. Branch remains
  `phase/p1-ledger-accounts-journals`, based on merged inbox checkpoint `966ec94`
  ([PR #3](https://github.com/Muhammad-Taha-Hussain056/LedgerSentinal/pull/3)).
  Verified storage commits are pushed: accounts/journals `7898cf3`, postings/
  immutable history `414849a`, deferred completeness/reversal `ef45a79`.
  Current read-repository changes are the next scoped reviewed checkpoint. No
  discarded/unrelated edits, force-push or P1 phase PR/merge occurred.
- **LEDGER-01.3: VERIFIED.** Guarded exact 42-input package applied to owned
  `ledgersentinel-p1-ledger-013-20261202`; actual full API 18 suites, 251/251 tests,
  zero skips, 51.355s, exit 0. All 23 new deferred balance/reversal tests passed,
  including actual invalid-COMMIT and complete fixture-absence proof. Database
  stopped and retained. Read-only runtime financial grants remain unchanged.
- **Current task: LEDGER-02.1 - VERIFIED.** Domain read ports/Symbols and
  AccountsRepository/JournalEntriesRepository are bound/exported by DatabaseModule.
  Production adapters use REPEATABLE READ, READ ONLY transactions for page/count
  and detail/relationship/legs. Identical kind filters, bounded safe offsets/counts,
  deterministic timestamp+UUID sorting, truthful empty/out-of-range pages, null
  missing detail. Aggregate balances sum all postings before account pagination;
  exact bigint/string normalization preserves cents and liability sign. Header
  magnitude remains separate from zero-sum postings; reversals link both ways.
  UTC SQL formatting retains microseconds under non-UTC sessions. No generic CRUD,
  new SQL/tables/grants, routes, services, write implementation or UI was added.
- **Focused contract ruling:** Two individually valid maximum payments exceed the
  former account-response money cap. Balance-specific accountBalanceSchema now
  accepts exact canonical aggregate strings; all input/payment/journal/posting
  magnitude limits remain unchanged. The optional preference question was
  unanswered during independent work; after reasonable response time the necessary
  balance-only representation correction was stated and recorded as an assumption,
  not user approval. Architecture AccountView rule and focused tests were updated.
  Initial two aggregate cases failed, then passed with the correction. Contract
  reviewer approved the scope. Its newline concern did not reproduce: unchanged
  code passed LF/CR/U+2028/U+2029 regression cases; reviewer independently retracted
  the finding. No unneeded format change was made. Exact decision/evidence is in
  [ledger-02.1-verification.md](ledger-02.1-verification.md).
- **Routine SQL verification:** New 57-input runner/manifest
  `tools/database/{verify-ledger-reads.mjs,ledger-02.1-review.json}` binds new
  repositories, DI/module, ports, tests and relevant contract sources. All 11 SQL/
  bootstrap/grant digests were programmatically IDENTICAL to approved 01.3 packet.
  No new migration authority inferred: routine verification used the same approved
  SQL and owned synthetic class on fresh project
  `ledgersentinel-p1-ledger-reads-20261203`, loopback 55432/ledgersentinel_test,
  separate private roles/process-only random passwords. Prior targets unchanged.
  Runner stopped owned PostgreSQL and retained volume after success. No reset,
  deletion, production migration, deployment or runtime financial INSERT enabled.
- **Actual verification (exit 0 unless marked):**

  | Check | Observed result |
  | --- | --- |
  | Initial ledger-read-mapping.spec.ts | Missing-module failure before implementation; not a pass |
  | Initial typecheck | Currency string literal widening; corrected and rechecked |
  | API typecheck/lint/build | Passed; build includes compiled contracts consumer |
  | Focused mapping tests | 12/12 pass, including exact large aggregate/strict numeric text/safe metadata |
  | API unit suite | 12 suites, 144/144 pass, zero skips |
  | Shared contract full suite | 3 files, 141/141 pass, zero skips |
  | Contracts typecheck/lint/build/verify:exports | Passed; 3/3 compiled ESM/CommonJS/public/private-boundary checks |
  | Main Next production + compiled-contract Next consumer builds | Both passed, exit 0 |
  | Runner syntax and 15 historical/current guards | Passed; earlier stale-fingerprint refusal during test editing was a correct fail-closed refusal, not a pass |
  | Exact 57-input read runner, reviewed flag and --verify-reviewed-ledger-reads | Full PostgreSQL-backed API: 20 suites,269/269 passed,zero skips, 85.648s,exit 0 |

- **Review and evidence limits:** Database verifier PASSED static SQL/query/
  transaction/DI/runner review; contract reviewer APPROVED after retraction.
  Populated repository tests inject owner rollback transactions, using nested
  savepoints, and prove projection SQL against PostgreSQL. Real Nest runtime-role
  test proves Symbol bindings and empty/missing reads. No populated runtime
  cross-connection visibility, concurrent snapshot, successful durable financial
  commit or BFF/API/browser financial journey is claimed here. Those remain
  later UOW/operation/vertical-flow checks. P1 remains incomplete.
- **Exact next action:** LEDGER-02.2 atomic financial unit of work: SERIALIZABLE,
  at most three whole-transaction retries, original-first lock order, consistent
  settlement+inbox completion, rollback and typed errors. Read existing financial
  port/contracts first; no invoice/reconciliation schema until P3. Prepare/review
  concrete INSERT grants/test-fixture execution scope before any newly required
  database authority. Preserve current branch and all owned retained resources.

## Historical P1 storage handoff - 2026-12-03

- **Git integration observed:** On the user's instruction to merge/branch before
  next work, verified inbox commit `15df00afe6cfccba95edd26a08c9326df0cd9a9c`
  was merged through [PR #3](https://github.com/Muhammad-Taha-Hussain056/LedgerSentinal/pull/3)
  into development as `966ec941d08b794335668976d7d4625b5a38128f`. Exact head/base,
  mergeable=true/clean, zero commit statuses/check runs/reviews/active branch rules
  were observed before merging. GitHub confirmed merged=true. Local development
  fast-forwarded; `git diff --exit-code 15df00a HEAD` passed (identical tree).
  A PowerShell array-wrapper initially falsely blocked the gate check; inspecting
  actual empty review/rule arrays resolved it before merge. No bypass occurred.
- **Current branch:** `phase/p1-ledger-accounts-journals`, created from clean
  updated development `966ec94`. This was a task checkpoint, not P1 completion.
  All existing work was preserved; the verified LEDGER-01.1 checkpoint is
  recorded in pushed commit `7898cf3` on this branch. Verified LEDGER-01.2 work is committed and pushed as `414849a`. New
  LEDGER-01.3 work remains uncommitted and preserved. No unrelated changes were discarded.
- **Completed task: LEDGER-01.1 - VERIFIED.**
  Existing approved P1 design was reused; architect provided a bounded checklist,
  with no new design approval requested. Added account/journal schemas, explicit
  exports, generated migration 0002 and metadata; no repositories/endpoints/UI.
  Unconstrained numeric/string timestamps preserve exact money and microseconds.
  Fixed account pairs, USD, finite/positive/scale/magnitude, evidence/actor/kind,
  non-self reversal, RESTRICT FKs, identity uniqueness and query indexes match
  the approved design. No runtime financial writes or initializer are enabled.
- **Execution package:** [ledger-01.1-migration-review.md](ledger-01.1-migration-review.md),
  `tools/database/{verify-journal-schema.mjs,ledger-01.1-review.json,ledger-01.1-runtime-grants.sql}`.
  Twenty-nine UTF-8 LF SHA-256 inputs bind the exact package. Fresh owned target
  `ledgersentinel-p1-ledger-011-20261202`, loopback 55432/ledgersentinel_test;
  distinct private migration/runtime roles; process-only random passwords; stop
  only and retain volumes. Installs unchanged inbox migrations plus 0002. Runtime
  gets SELECT only on the new tables; prepared row tests use rollback-only owner
  transactions. The user approved the concrete package by continuing in reply
  to its execution request. Its exact 29 fingerprints passed; reviewed bootstrap,
  migrations 0000/0001/0002 and read-only grants were applied on the owned target.
- **Verification actually observed (exit 0 unless stated):**

  | Check | Result |
  | --- | --- |
  | Initial journal-schema.spec.ts | Missing account-schema module failure before implementation; not a pass |
  | Focused journal-schema.spec.ts | 3/3 passed |
  | `npm.cmd --prefix apps/api run db:generate -- --name=ledger_accounts_journals` | Generated 0002: accounts 6 columns/2 indexes; journals 13 columns/6 indexes/2 FKs; inbox unchanged |
  | Repeat `npm.cmd --prefix apps/api run db:generate` | No schema changes, nothing to migrate |
  | `npm.cmd --prefix apps/api run typecheck` | Passed after correcting a test fixture's widened enum; initial type error retained as failed history |
  | `npm.cmd --prefix apps/api run lint` | Passed after replacing an unsafe Jest asymmetric matcher and fixing multiline call formatting; initial two lint findings were not a pass |
  | `npm.cmd --prefix apps/api run build` | Passed, including compiled contracts consumer |
  | `npm.cmd --prefix apps/api run test:unit` | 10 suites, 130/130 passed, zero skips; integration suites intentionally excluded |
  | `node --check tools/database/verify-journal-schema.mjs` | Passed |
  | `node --test tools/database/verify-inbox.test.mjs tools/database/verify-journal-schema.test.mjs` | 6/6 passed; guards only, no startup/migration |
  | `ALLOW_TEST_DATABASE_MIGRATIONS=reviewed` + `node tools/database/verify-journal-schema.mjs --apply-reviewed-ledger-01.1` | Applied reviewed package; 14 suites, 209/209 tests, zero skips, 13.352s, exit 0; includes 49 new engine tests |

- **Final audit:** All 29 fingerprints, exact three-migration journal and review
  links checked successfully; `git diff --check` passed. Final corrected typecheck
  and 6/6 packet guards passed again.
- **Review:** Independent database verifier PASSED static schema/SQL/metadata/
  privileges/runner review, no concrete blocker. It performed no builds/tests or
  database execution. Later immutable journal/posting, completeness/balance and
  inverse-reversal protections remain LEDGER-01.2/01.3; this is no financial-flow
  completion claim. The executed inbox packet stays frozen and its guard test
  now expects refusal after the later shared schema/journal changes; current full
  DB verification uses the separate new package.
- **Actual execution:** Gate C approval received for this package; migrations and
  runtime read-only grants applied. Full API suite passed 209/209 across 14 suites,
  no skips, exit 0. The runner stopped its owned PostgreSQL service; volume retained.
- **Completed task: LEDGER-01.2 - VERIFIED.** Added
  `postings.schema.ts` (five columns, signed exact money, two RESTRICT FKs, three
  indexes), migration 0003 and custom 0004 unconditional journal/posting UPDATE/
  DELETE rejection (including no-op updates). Trigger function is invoker-rights
  with pg_catalog search path, fixed sanitized 23514 error. No account mutation
  trigger was added. Runtime financial tables remain SELECT-only until 01.3.
- **Tests:** `postings-schema.spec.ts` initially failed on the absent module, then
  passed 2/2. Prepared `ledger-immutability.int.spec.ts` covers signed bounds,
  precision/special values/FKs/pair uniqueness/timestamps, owner mutation blocks
  and unchanged rows, physical/catalog ownership and actual runtime denial probes.
  All prepared mutations/negative DDL probes are rollback-only; catalog proof
  precedes TRUNCATE/DDL tests. Existing journal deletion regression now expects
  immutable 23514 instead of FK 23503, with FK catalog/missing-target evidence
  retained. No protections are disabled for tests.
- **New offline results (actual exit 0):** typecheck, lint, API build; unit suite
  11 suites, 132/132 passed, zero skips; syntax check; nine historical/current
  packet guards passed. Repeat db:generate reported no schema changes. Independent
  database verifier PASSED static review with no concrete blocker; it ran no tests
  or database operations. Actual PostgreSQL execution then passed as recorded below.
- **New package:** [ledger-01.2-migration-review.md](ledger-01.2-migration-review.md)
  binds 36 UTF-8 LF SHA-256 inputs, new runner/grants, migrations 0000-0004,
  metadata/schema exports and integration fixtures. Exact fresh owned target
  `ledgersentinel-p1-ledger-012-20261202`, loopback 55432/ledgersentinel_test;
  distinct private roles/passwords and stop-retain controls unchanged. The
  executed 01.1 packet stays frozen and its guard now refuses later changes.
- **Actual LEDGER-01.2 execution:** User continued in reply to the concrete
  package approval request. All 36 fingerprints passed; guarded runner applied
  migrations 0000-0004 and reviewed role/grant SQL on fresh owned target
  `ledgersentinel-p1-ledger-012-20261202`. Full API: 16 suites, 228/228 passed,
  zero skips, 12.604s, exit 0. Includes 17 new engine tests plus two unit tests.
  Runner stopped the owned PostgreSQL service; volume retained. No reset/delete.
- **Completed task: LEDGER-01.3 - VERIFIED.** Added custom
  migration 0005 with empty financial-store preflight, shared invoker validator
  and AFTER INSERT ROW constraint triggers on journal headers and postings,
  DEFERRABLE INITIALLY DEFERRED. Final state requires two distinct permitted
  accounts, exact zero sum/header signs/magnitude; reversal requires original
  PAYMENT, equal amount/currency/settlement microseconds, two original legs and
  two exact inverse legs. Existing immutable triggers and identity/pair uniqueness
  remain. Runtime financial SELECT-only permissions are retained until the later
  reviewed unit-of-work package; no runtime financial writes or seeds enabled.
- **Prepared tests:** `ledger-balance.int.spec.ts`,
  `ledger-reversal-invariant.int.spec.ts`, `ledger-invariant-fixture.ts`.
  Valid-state probes force pending checks inside rollback-only transactions;
  actual invalid-COMMIT tests for zero/one leg assert 23514 and prove every
  attempted account/event/header/posting ID absent. Installed Drizzle transaction
  code was inspected: dedicated pool client, ROLLBACK on COMMIT failure, finally
  release. Independent posting trigger forced while header trigger remains
  deferred; other probes cover exact limits, wrong magnitudes/signs, empty header
  beside valid header, immediate mode, append uniqueness, inverse reversal/time,
  missing original legs, reversal-of-reversal and duplicate reversal identity.
  No successful durable commit or two-session concurrency evidence is claimed.
- **Offline evidence:** custom artifact generation succeeded, repeat generation
  found no schema changes. Typecheck/lint/build passed after removing one unused
  test import (initial lint failure was not a pass). Unit suite passed 132/132
  across 11 suites, zero skips; new integration suites intentionally not invoked.
  Runner syntax and 12 historical/current packet guards passed with no startup.
  Independent database verifier PASSED static SQL/security/metadata/runner review,
  no concrete blocker; it performed no builds/tests/database operations.
- **New exact package:** [ledger-01.3-migration-review.md](ledger-01.3-migration-review.md)
  with 42 UTF-8 LF SHA-256 inputs. Fresh owned project
  `ledgersentinel-p1-ledger-013-20261202`, loopback 55432/ledgersentinel_test,
  existing private migration/runtime roles and process-only random passwords.
  Installs unchanged 0000-0004 plus new 0005, reviewed grants, full API tests,
  then stops only the owned service and retains its volume. The user approved this exact package by continuing in reply to its execution
  request on December 3; actual execution results follow. Executed 01.2 packet stays frozen; its guard now refuses
  the expanded migration journal. No prior target is modified.
- **Actual LEDGER-01.3 execution (2026-12-03):** All 42 fingerprints passed;
  guarded runner applied migrations 0000-0005 and reviewed roles/grants on fresh
  owned project `ledgersentinel-p1-ledger-013-20261202`. Full API: 18 suites,
  251/251 tests passed, zero skips, 51.355s, exit 0. Includes all 23 new deferred
  balance/reversal tests. Invalid COMMIT and fixture-absence checks passed. Runner
  stopped its owned PostgreSQL service and retained its volume. No reset/delete.
- **Exact next action:** LEDGER-02.1 immutable read repositories/projections under
  the approved design. Keep runtime financial writes disabled until the reviewed
  unit of work. P1 remains incomplete; no P2 start, phase PR, production migration
  or deployment. Preserve all changes and continue on the P1 branch.

## Historical verified inbox handoff - 2026-12-02

- **User authority:** The user approved the concrete P1 schema review by replying
  to its approval request with an instruction to complete implementation, then
  asked to continue. Schema approval is recorded, not requested again. Original
  separate Gate C execution was then approved by the user's continuation in reply
  to the exact execution request. The reviewed inbox SQL/roles were applied to its
  owned target. No future/production migration authority is inferred. Git delivery remains scoped to verified phase work on
  development; no P1 phase completion/PR is claimed.
- **Git preservation:** Still on `phase/p1-ledger-inspection-reversal`, based on
  clean development `18c5e32`. Existing review/handoff edits were preserved. New
  schema/migration/tests/runner/review edits are preserved in the verified inbox
  task checkpoint on this phase branch. No P1 phase PR/merge, reset or discarded
  edits occurred. The task checkpoint is separate from unfinished P1 delivery.
- **Current task: INGESTION-01 - VERIFIED.**
  Fourteen architecture columns and three indexes are defined/exported. Status
  values derive from shared contracts; Zod's options array is narrowed to a
  nonempty tuple for the installed Drizzle signature. JSON evidence stays typed,
  versions use bigint, timestamps use string mapping to retain microseconds.
  Provider/text/hash/object/counter/finite-time checks and defaults are generated.
- **Artifacts:** `apps/api/src/database/schema/{webhook-events.schema,index}.ts`;
  `apps/api/drizzle/0000_inbox_schema.sql`, custom `0001_inbox_immutability.sql`
  and generated journal/snapshots. The invoker-rights trigger rejects changes to
  accepted ID/provider/event identity/type/payload/hash/created_at. P2 transition
  policies and production canonical acceptance hashing remain outside this slice.
- **Exact execution package:** [ingestion-01-migration-review.md](ingestion-01-migration-review.md)
  links bootstrap/grants SQL and the guarded `tools/database/verify-inbox.mjs`.
  It now pins 23 files (including the corrected health integration test and
  Compose/config/lock/Jest/Drizzle/target guard and
  metadata) with UTF-8 LF SHA-256 fingerprints. Target is fresh owned project
  `ledgersentinel-p1-inbox-20261201` (stopped/retained); the identical-SQL rerun
  uses fresh `ledgersentinel-p1-inbox-20261202-rerun`. Both use loopback port 55432,
  ledgersentinel_test,
  distinct ledgersentinel_migrator and ledgersentinel_runtime roles. Passwords
  are generated in process; no credential files, argv values or output.
- **Prepared runtime checks:** `test/inbox-schema.int.spec.ts` plus guarded harness
  and synthetic fixture cover storage rejection, duplicate identity/concurrency,
  immutable-field trigger behavior and runtime grants/ownership/memberships/
  database CREATE/TEMP. Negative destructive-rights probes are rollback-only and
  require prior catalog proof; one synthetic duplicate winner is retained. These
  tests never migrate/provision/reset a target themselves. All 26 inbox cases
  passed on both approved test targets. Final full API rerun: 12 suites, 157/157
  passed, zero skips, exit 0.
- **Fresh observed offline verification (exit 0 unless noted):**

  | Command | Actual result |
  | --- | --- |
  | Initial focused inbox-schema.spec.ts | Expected missing-schema failure before implementation; not a pass |
  | `npm.cmd --prefix apps/api run test -- --runInBand --runTestsByPath test/inbox-schema.spec.ts` | 4/4 pass: bound parameters/exact JSON, bigint and timestamp mapping, unknown event name |
  | `npm.cmd --prefix apps/api run db:generate -- --name=inbox_schema` | Generated one 14-column/3-index table migration offline |
  | `npm.cmd --prefix apps/api run db:generate -- --custom --name=inbox_immutability` | Custom artifact and metadata generated offline; trigger then authored/reviewed |
  | `npm.cmd --prefix apps/api run db:generate` | Second generation: no schema changes, nothing to migrate |
  | `npm.cmd --prefix apps/api run typecheck` / `lint` / `build` | Passed; typecheck/lint include prepared integration files; build includes contracts consumer |
  | `npm.cmd --prefix apps/api run test:unit` | 9 suites, 127/127; all PostgreSQL integration suites intentionally not invoked |
  | `node --check tools/database/verify-inbox.mjs` | Passed syntax check |
  | `node --test tools/database/verify-inbox.test.mjs` | 3/3 pass; approval/fingerprint refusal and secret-output checks only, no startup/migration |
  | Final review-document/manifest/journal audit and `git diff --check` | Passed: 22 inputs, exact two-migration journal, one table, local links and honest unverified DB status |

- **Independent review:** Database/SQL reviewer PASSED static review after direct
  execution inputs were added to fingerprints and prepared catalog assertions
  expanded to database CREATE/TEMP and enum/function ownership. No concrete static
  SQL blocker remains. This is not actual engine/privilege verification. The
  schema fixture's SHA(JSON.stringify) is explicitly test-only, not acceptance
  canonicalization or production duplicate-content behavior.
- **Actual execution (2026-12-02):** Approved runner applied the reviewed role
  bootstrap, migrations 0000/0001 and grants. Inbox integration: 26/26 passed.
  Full API: 156/157 passed (12 suites); existing health HTTP test timed out at
  5 seconds. Original owned project was stopped; volume/data retained. No reset.
- **Correction:** Existing composed-health test now has a 15-second integration
  deadline to accommodate Nest startup, its bounded 6-second dependency probe and
  shutdown. Assertions/security behavior remain unchanged. Updated typecheck,
  lint and 3 guard tests passed. Fresh owned rerun with identical four SQL digests
  passed 157/157 across 12 suites with exit 0; the runner stopped the owned service.
  The manifest binds 23 files including that test. Independent
  static correction review PASSED. This routine test rerun stays within the
  approved synthetic target class and preserves the original volume.
- **Final runtime evidence:** `ALLOW_TEST_DATABASE_MIGRATIONS=reviewed` with
  `node tools/database/verify-inbox.mjs --apply-reviewed-ingestion-01` completed
  successfully on fresh ledgersentinel-p1-inbox-20261202-rerun. Actual full Jest
  output: 12 suites passed, 157 tests passed, no skips, 19.861s, exit 0. Both owned
  projects are stopped and retained. The original 156/157 result is retained above
  as failed-run history, not substituted for this final pass.
- **Git checkpoint:** The focused commit `feat: define and verify durable inbox
  schema` records this verified slice, reviewed schema/migration package, test
  timing correction and handoff on the P1 branch. A task checkpoint is not P1
  phase completion; no phase PR/merge yet. Use git log for its exact revision.
- **Next action:** LEDGER-01.1 accounts/journal schema implementation under the
  already approved P1 design. Generate/review its SQL before separately authorizing
  that new migration package. No later ledger migration has been applied.

## Historical P0 delivery handoff - 2026-11-30

- **Scope and authority:** Finish P0, then stop and await instruction before P1.
  The user explicitly authorized scoped commits/pushes/PR/merge and corrected the
  target to `development`. Schema approval, migrations, resets and deployment are
  not authorized by that Git instruction.
- **Integration: COMPLETE.** Code `593c12ba4cb1f3fe624b688934e6e15c22052568`
  on `phase/p0-trusted-browser-foundation` was pushed and merged through
  [PR #1](https://github.com/Muhammad-Taha-Hussain056/LedgerSentinal/pull/1)
  into development as `399a167465c819d2755e42cef541b3dadc9e4b52`.
  GitHub confirmed merged=true on November 30. The exact PR head was mergeable/clean;
  active branch rules, commit statuses, check runs and remote reviews were all zero.
  Independent local specialist reviews and all required local gates passed. No
  protection was bypassed. Local development fast-forwarded and `git diff --exit-code
  593c12b HEAD` confirmed an identical tree. This documentation-only follow-up records
  that observed merge. All initial tracked/untracked work was preserved and delivered;
  no blind staging, discarded edits or force-push occurred.
- **Delivered:** SETUP-06.2 global strict DTO validation and RFC-9457 filter;
  actual OpenAPI route/pagination metadata; public minimal database-backed health
  through a narrow health port. WEB-00 maintained design/interaction ownership;
  DEMO-01 trusted process-only 900-second JWT launcher; WEB-01 health-only BFF and
  server adapter; WEB-02 isolated queries/hydration and typed field/root errors;
  WEB-03 preparation-page readiness and real browser outage/recovery.
- **Boundaries:** No domain tables/endpoints, login/refresh/issuance API, financial
  claims, unavailable navigation, Redis startup, migrations, reset or deletion.
  Health is public; protected browser financial operations are first proved in P1.
  Import-envelope policy is documented for later independent per-row validation;
  this phase does not claim an invoice-import implementation. No workspace-nav
  placeholder was added for the sole preparation route.
- **Fresh observed verification (all exit 0, no skipped tests):**

  | Command | Result |
  | --- | --- |
  | `node tools/verification/p0-services.mjs backend` | 10 suites; 127/127 including real PostgreSQL and composed HTTP health |
  | `npm.cmd --prefix apps/api run typecheck` / `lint` / `build` | Passed; build includes compiled contracts consumer |
  | `pnpm --filter @project/web exec vitest run --maxWorkers=1` | 4 files; 34/34 |
  | `pnpm --filter @project/web run build` | Production app and separate compiled-contract Next consumer passed |
  | `pnpm turbo run typecheck lint --filter=...[HEAD]` | 7/7 tasks; latest run 3 cached, 4 executed; prior full run 0 cached |
  | `pnpm --filter @project/contracts exec vitest run --maxWorkers=1` | 126/126 |
  | `pnpm exec tsx --test tools/demo/provision-operator.test.ts` | Parent independently verified 15/15; no credential output |
  | `node --test tools/verification/workspace.test.mjs tools/verification/compose.test.mjs tools/verification/ui-contract.test.mjs` | 14/14 |
  | `node tools/verification/p0-services.mjs browser` | Final production Chrome run: 3/3, including keyboard, 390px/reduced-motion, real BFF/API/DB outage/recovery and stable action position |
  | Premium `audit_project.py . --mode strict` | 0 findings; ignored artifact `.superpowers/p0-premium-audit.json` |
  | `pnpm dlx --package=@google/design.md@0.3.0 designmd lint DESIGN.md` | 0 errors; 2 known CSS-consumed muted/border token warnings |
  | `git diff --check` and changed UI anti-pattern/client-secret scans | Clean; no client-bundle secret variable matches |

- **Review and corrected failures:** Independent security/API-contract and frontend
  standards/accessibility static reviewers approved. Actual NextRequest regression
  exposed loopback-to-localhost URL normalization; exact Host/Origin/fetch-site
  checks remain authoritative (24/24 focused BFF tests). Delayed browser testing
  exposed native disabled focus loss; busy now uses aria-disabled plus an activation
  guard, with component and browser proof. Screenshot QA exposed reference-message
  layout shift; the reserved status region and browser position assertion fixed it.
  Initial worker startup timeout and an overlapping install/test attempt were not
  counted as passes. A form harness now subscribes to RHF errors. Cold API startup
  uses a bounded 40-second window. All original failure outputs were inspected.
- **Owned resources:** Backend project `ledgersentinel-p0-1796035011513` and final
  browser project `ledgersentinel-p0-1796036384402` are stopped, volumes/data retained.
  Intermediate owned attempts `1796035648436`, `1796035775935`, `1796036019740`,
  `1796036221996` (same `ledgersentinel-p0-` prefix) are also stopped and retained.
  Owned API and Next processes were stopped by the runner. Screenshots remain in
  ignored test-results; ready/unavailable narrow captures were visually inspected.
- **Environment and review limits:** Node 24.10.0/pnpm 10.24.0 verified; exact new
  package versions and Next normalization are in toolchain.md. Elevated tool access
  is needed here, gh is absent, and GitHub delivery uses the existing Git credential
  without printing/storing it. Remote heads/open PRs were inspected, development
  refreshed, push permission confirmed, active development rules returned an empty
  list. No protection or check will be bypassed. Missing specification references
  remain known gaps; no formal screen-reader or full WCAG certification is claimed.
- **Next action: WAIT for the user's instruction before P1.** P0 delivery is
  confirmed. Do not create a P1 implementation branch or start its schema/backend/UI
  work until instructed. P1 first requires schema review and explicit disposable
  migration authorization; Git delivery authority never bypasses those gates.

## Historical session handoff - 2026-11-19

- **Current task: SETUP-06.1 - VERIFIED, uncommitted completion changes.** JWT verification, explicit public/protected route metadata, immutable fixed operator context, capability checks, and global AuthN-before-AuthZ wiring are implemented. No domain endpoints, login/refresh/provisioning endpoint, schema/migration, or SETUP-06.2 behavior was added.
- **Git and user rule:** Branch `chore/setup-06-1-operator-auth`; HEAD remains `d29452b`. Local development `8bb6057` contains the earlier SETUP-05 merge. Keep the current working-tree changes uncommitted and unstaged. Never commit or push unless explicitly requested; task approval, continuation and branch-workflow approval are not Git delivery approval. The rule is persisted at the top of AGENTS.md. Do not undo earlier commits or discard untracked source files.
- **Implementation:** AuthN clears any pre-existing actor; requires one bounded bearer header; verifies HS256-only signature, configured issuer/audience, fixed `demo-operator` subject, expiry/nbf and max age; requires integer iat/exp with no future iat and at most 900 seconds lifetime. Capabilities must be known, unique, and bounded by the server allowlist. AuthZ uses server-owned route policy and ignores client body/header identity. The verified actor and capability array are frozen. Public exemptions require explicit metadata; AuthN can override a public controller at handler scope. Public webhook metadata does not replace later HMAC verification.
- **Runtime configuration:** Explicit LOCAL_DEMO_MODE=true, canonical base64url OPERATOR_JWT_SECRET representing 32-64 random bytes, and configured OPERATOR_JWT_ISSUER/OPERATOR_JWT_AUDIENCE. No default key or implicit dotenv loading. Missing/unsafe configuration prevents startup with a generic error. Actual values stay process-only; .env.example lists empty names. Browser credentials/BFF integration and trusted provisioning remain later tasks.
- **Files:** `apps/api/src/guards/auth-n.guard.ts`, `operator-jwt.configuration.ts`, `auth-z.guard.ts`; `src/decorators/{public,auth-n,auth-z,current-user}.decorator.ts`; `src/gateway.module.ts`; API package and workspace lockfile. `test/operator-auth.spec.ts` is now real JWT/global-guard HTTP coverage; the existing 24 capability tests are preserved in `test/operator-authz.spec.ts`. `test/operator-auth-fixture.ts` provides random process-only keys. Prior harness/parser/interceptor fixtures explicitly override config and mark only their test controllers public. AGENTS.md, .env.example, README, architecture/toolchain/execution docs are updated.
- **Passing verification (fresh 2026-11-19; observed exit 0):**

  | Command | Observed result |
  | --- | --- |
  | `npm.cmd --prefix apps/api run test -- --runInBand --runTestsByPath test/operator-auth.spec.ts test/operator-authz.spec.ts` | 2 suites; 53/53 passed (29 HTTP/config and 24 capability unit tests) |
  | `npm.cmd --prefix apps/api run test -- --runInBand` | 8 suites; 111/111 passed, including real PostgreSQL |
  | `npm.cmd --prefix apps/api run typecheck` | Passed |
  | `npm.cmd --prefix apps/api run lint` | Passed, zero warnings allowed |
  | `npm.cmd --prefix apps/api run build` | Passed, including compiled contracts consumer |
  | `node --test tools/verification/workspace.test.mjs tools/verification/compose.test.mjs` | 12/12 passed |
  | Direct compiled bootstrap with synthetic process-only config | Started on loopback; probe returned 404 with safe correlation; owned process stopped |
  | Compiled bootstrap without OPERATOR_JWT_SECRET | Refused startup with generic auth configuration error, exit 1 as expected |

- **Review:** Independent read-only review approved with no substantive security/correctness findings; it inspected the installed JWT verifier and global guard order. Minor deferred test suggestions: truly missing iat via noTimestamp signing, duplicate capability claims, and clearing a pre-existing request.actor. The implementation enforces these checks, but dedicated cases are not claimed. Prior optional URL-encoded parser edge coverage also remains deferred.
- **Environment/dependencies:** Node 24.10.0, pnpm 10.24.0, pinned @nestjs/jwt 11.0.2 with jsonwebtoken 9.0.3. The JWT 12 ESM-only trial was removed after proving incompatible with existing CommonJS Jest; no toolchain migration was introduced. Backend commands need the existing elevated tool access to Node/npm and Docker in this environment; no machine PATH change was made. Fresh child-process smoke orchestration timed out, so it is not counted as proof; direct compiled startup/probing and missing-key startup checks passed separately.
- **Owned resources:** Final real-DB proof used Compose project `ledgersentinel-setup061-20261119171724`, pinned PostgreSQL, loopback port 55432, exact `ledgersentinel_test`. Random credentials were process-only. The container was stopped; its data/volume/network were retained. The direct smoke server process was stopped. No Redis startup, schema generation, migration execution, grants, reset or deletion occurred. Configured role separation is not evidence of DB privileges.
- **Persistent storage decisions:** Docker data already resides on D through the established junction; its verified C rollback copy was removed with prior explicit approval. Keep all apps/extensions and do not repeat storage moves/deletions. User npm/pnpm caches use D; project-specific caches/store remain under the D-drive repository. Credentials never belong in handoffs.
- **Next task:** SETUP-06.2 - validation, RFC-9457 problems, route metadata and health (NOT_STARTED). Present its concrete scope/files/verification before starting a new task. No commit or push is implicitly authorized. Parser/guard failures precede interceptors, so the current handler logger does not claim coverage of those failures. The standalone DatabaseModule stays outside AppModule until its owning composition task.

### Planning handoff update — 2026-11-30

- The user requested complete three-tier phases and selected the installed frontend-design + frontend-design-premium skills. Preserve the established documentation style, root DESIGN.md, shared UI tokens, and explicitly loaded applicable `.claude` skills/rules/agent contracts.
- [phases.md](phases.md) now governs delivery: P0 foundation → P1 ledger plus its UI → P2 ingestion plus its UI → P3 invoices/matching plus its UI and coordinated reversal → P4 final packaging/regression. Module labels M1–M5 remain ownership labels.
- Existing verified task results above are historical evidence from November 19. This planning update does not rerun tests, complete implementation tasks, approve domain migrations, or change the current branch/integration status.
- SETUP-06.2 remains the next implementation task. New unchecked tasks below move trusted provisioning, minimal fixtures and phase/browser checks to their actual prerequisite positions. Do not recreate already verified setup or treat planning approval as commit/push authority.

## 1. Baseline, corrections, and execution gates

The attached task-template request guides the slicing format. Where its examples conflict with the product/architecture, the baseline wins:

- Candidate discovery is exact amount/currency eligibility with reference/date evidence, not four-factor weighted scoring.
- Ingestion screens show processing records with manual refresh; no sockets or realtime telemetry.
- Operator retry targets a durable failed inbox record, not a new dead-letter queue product.
- PostgreSQL uniqueness and transactional state own idempotency. Redis check-and-set locks are optional contention optimizations, not a required financial guard.
- Preserve the architecture's five logical modules. Feature UI remains M4 ownership, but each feature's `-05` tasks execute in the same vertical phase as its database/backend. [phases.md](phases.md) supersedes the old backend-first delivery order. Integration/packaging remains M5.
- Immutable financial/history records have no generic update/delete CRUD. Repository tasks implement only approved semantic operations.
- Database migrations follow actual dependencies, not filename examples. The inbox table must exist before a ledger foreign key references it.
- HTTP reads from Server Components use the server-only Nest adapter; browser operations use the allowlisted BFF. Neither path accesses PostgreSQL or Redis from Next.js.

**Gate A — Baseline review:** Confirm product scope, schema, technical choices, and package-manager resolution before implementation. Drafting this roadmap does not silently freeze those documents.

**Gate B — Toolchain/environment:** Approve the compatible exact-version matrix and the disposable local environment. The attachment requests PostgreSQL 16 and Redis 7.2; treat those as proposed major/minor container targets, with supported patch/image digests checked before pinning. Preserve Node 24.10.x–24.x and pnpm 10.24.0 unless explicitly revised.

**Gate C — Database:** Review generated SQL, custom invariant migrations, privileges, and the target environment before applying migrations. INGESTION-01 and LEDGER-01.1/01.2/01.3/02.2 executions were explicitly approved for their reviewed owned-test packages and are verified; later migration packages still require their own execution authority. No resets, production migration or deployment is authorized.

**Gate D — Feature completion:** Complete the feature's tests, typecheck/build, lint, and bounded diff review before advancing. Schema/contract changes have one owner each. Use specialist review at the schema and final integration gates rather than for each small task.

**Gate E — Public deployment:** Outside this roadmap's execution authority. A local-only BFF/operator trust model must not be published unchanged.

## 2. Global constraints and task rules

- One local workspace; one operator; synthetic records only. No tenant/user/session tables, login product, real payments, OCR, PDFs, FastAPI, automatic matching, write-offs, or public deployment.
- USD only, at most two decimal places; decimal strings on the wire; exact integer-cent arithmetic internally; no floating-point money or silent rounding.
- Two fixed accounts, exactly two journal postings, exact zero balance, one full reversal with a required reason; ON DELETE RESTRICT for all financial/history relationships.
- Database balance checks cover header insertion as well as posting insertion. Engine protections prevent later append, UPDATE, DELETE, and runtime TRUNCATE/DDL.
- Use repository interfaces, Symbol injection tokens, constructor injection, clean domain projections, and parameterized queries. ORM types stay inside database infrastructure.
- Financial/approval/reversal transactions are SERIALIZABLE with bounded whole-transaction retries. Lock the original journal before an affected invoice. No network calls inside these transactions.
- All cross-cutting artifacts stay in `apps/api/src/{decorators,filters,guards,interceptors,interfaces,middleware,pipes}` and are globally wired as specified.
- Unknown input fields are rejected. Invoice imports validate the envelope first and each row independently so partial-success reporting works.
- Protected API responses use verified actor context, never caller-supplied actor/workspace/permissions. Errors use RFC-9457, not the success envelope.
- Frontend features do not import sibling features. Thin routes compose public feature exports. Server data belongs in TanStack Query; forms use RHF/Zod; text lives in feature `messages.ts`.
- Root workspace installation uses the proposed pnpm exception; backend scripts use `npm --prefix apps/api run ...`. Do not produce a second npm lockfile. This remains gated by A.
- Estimate **15–20 minutes per task as a planning target**, not a guarantee. If the failing test plus deliverable cannot fit one focused session, split it into named child tasks here before implementation. Never declare a stub or skipped test a completed slice just to meet the estimate.
- For behavior: write the named failing tests, confirm the expected failure, implement the smallest complete interface/export, then run the stated command. For configuration, validate the real configuration/build rather than adding tests that merely echo its text.
- Each task ends with its verification command, recorded result, diff review, and a focused commit only when commits are authorized. Do not stage unrelated toolkit files. Git was initialized with documentation baseline `8da956a`; `development` is the integration branch and task branches start from it.

### 2.1 Command and test conventions

All commands below run from the repository root in PowerShell unless stated otherwise. They are **future commands**, becoming runnable only when their owning setup task creates the named script/configuration and implementation is authorized. None were run to verify an application during planning.

| Command family | Established by | Contract |
| --- | --- | --- |
| `npm --prefix apps/api run typecheck`, `build`, `lint` | SETUP-01.2 | Local installed compilers/linter, no hidden network installs. |
| `npm --prefix apps/api run test -- --runInBand --runTestsByPath <path>` | SETUP-01.2 | Jest config rooted at `apps/api`; accepts explicit unit, DB-integration, and HTTP spec paths. Missing tests fail; no pass-with-no-tests. |
| `pnpm --filter @project/contracts run typecheck` / `exec vitest run <path>` | SETUP-03.1 | Workspace package with explicit exports and compatible runtime consumption. |
| `pnpm --filter @project/web run typecheck` / `build` / `lint` | SETUP-01.3 | Next package scripts with strict TypeScript and local dependencies. |
| `pnpm --filter @project/web exec vitest run <path>` | SETUP-01.3 | Frontend unit/component verification with network fixtures through MSW. |
| `npm --prefix apps/api run db:generate`, `db:migrate` | SETUP-04 | Generation targets reviewed schema; migration execution requires disposable test-DB configuration and Gate C. Never production or an unspecified database. |
| `pnpm exec playwright test tests/e2e/<file>` | SETUP-01.3 | Root Playwright config with `tests/e2e`, API/web readiness, isolated fixtures, and cleanup limited to disposable environments. |
| `node --test tools/verification/<file>.test.mjs` | Named setup task | Real validation of the named configuration/architecture contract; Node test runner, no downloaded tools. |

Database integration tests require PostgreSQL and migrations at their named dependency revision. Their harness must refuse non-test databases. Unit tests do not require Redis/PostgreSQL. Fault tests start/stop only their owned disposable services; never flush a shared Redis instance or remove a developer's volumes.

**Dependency bootstrap:** During authorized implementation, every setup task that creates or changes a package manifest runs root `pnpm install` before its verification commands and records the lockfile change. Introduce `workspace:` dependencies only after their target package manifests exist: API does not import contracts in SETUP-01.2, and SETUP-03.2 adds the API/web contract dependencies. Root Playwright/TS-runner dependencies are declared before their named commands are used. Do not solve bootstrap failures with global installs, `npx` downloads, fake tests, or empty-package fallback.

### 2.2 Fixed interface ownership

| Owner / file | Interface consumed by later tasks |
| --- | --- |
| Contracts: `packages/contracts/src/index.ts` | Public money, pagination, problem, simulator-event, ledger, invoice, candidate, approval, and processing schemas/types; explicit safe exports. |
| Database: `apps/api/src/database/financial-unit-of-work.port.ts` | Semantic atomic settlement/reversal/approval operations and their domain inputs/results. No exported Drizzle transaction type. |
| Ledger: `apps/api/src/ledger/domain/ledger.port.ts` | `PostSettledPayment`, `ReversePayment`, `ReadLedger` use-case contracts matching architecture M1. |
| Ingestion: `apps/api/src/ingestion/domain/webhook-events.repository.port.ts` | Accept/find, due-page, locked processing, guarded failure recording, and guarded manual retry. No identity/payload mutation methods. |
| Reconciliation: `apps/api/src/reconciliation/domain/reconciliation.repository.port.ts` | Row import, bounded invoice/candidate/history queries, and atomic approval; no ledger ORM access. |
| Web: `apps/web/src/lib/api/server-api.ts`, `browser-api.ts` | Server-only Nest HTTP adapter and browser same-origin BFF client; preserve named contract/status/problem semantics. |

Signatures use named input/result objects, not positional parameter lists. Freeze the following declarations in the owning files before dependent work: `PostSettledPayment.execute(input: PostSettledPaymentInput): Promise<PostSettledPaymentResult>`, `ReversePayment.execute(input: ReversePaymentInput): Promise<ReversalResult>`, `ImportInvoices.execute(input: InvoiceImport): Promise<ImportResult>`, and `ApproveMatch.execute(input: ApproveMatchInput): Promise<ApprovalView>`. Post-settlement input names `sourceEventId` and the normalized SimulatorEvent; its result names `journalEntryId` and `created`. Reversal input names verified `actor`, `originalJournalEntryId`, and `reason`. Approval input names verified `actor`, `invoiceId`, and `journalEntryId`. The wire result fields come from architecture §7.1. Actor is internal-only and is never part of a browser body.

The shared financial unit of work owns the complete worker transaction, including inbox outcome and journal writes. Reuse M1's pure money/mapping policy inside it; never call an independently committing M1 service from an outer worker transaction and assume the two commits are atomic. Other API use cases invoke their own semantic atomic operations on that same infrastructure adapter. Do not invent a second interface with a similar name in another module.

## 3. Review focus

| High-risk condition | Required expected behavior | Owning tests |
| --- | --- | --- |
| Same settlement arrives under different event IDs | Existing result for identical normalized financial fields; permanent conflict for changed fields | INGESTION-03.4 |
| Old worker fails after another succeeds or manual retry starts | Stale failure cannot overwrite terminal outcome or new processing version | INGESTION-02.2, INGESTION-03.5 |
| Approval and reversal race | One consistent invoice/payment outcome; no active link to a reversed payment | RECONCILIATION-03.4, E2E-01.3 |
| One invalid row in a valid import | Per-row INVALID result while independent valid rows import | RECONCILIATION-03.1, RECONCILIATION-04.1 |
| Queue loses accepted work or worker crashes after commit | Durable redispatch and existing-result recovery; no duplicate money | INGESTION-03.3, E2E-01.2 |

## 4. Ordered three-tier phase map

| Phase | Database / backend task order | Frontend and integrated completion |
| --- | --- | --- |
| P0 — Foundation | Preserve completed SETUP through 06.1; finish SETUP-06.2, then DEMO-01 provisioning | WEB-00 → WEB-01 → WEB-02 → WEB-03; real browser/BFF/API/DB readiness |
| P1 — Inspect and reverse a payment | INGESTION-01 schema prerequisite → LEDGER-01.1–04.3 → DEMO-02 controlled fixtures | LEDGER-05.1–05.3 → PHASE-01-GATE; unmatched-payment inspection and full reversal |
| P2 — Receive and recover payments | INGESTION-02.1–04.3 | INGESTION-05.1–05.3 → E2E-01.1/01.2; signed intake, processing/ledger views and recovery |
| P3 — Import and approve invoices | RECONCILIATION-01.1–04.3, including atomic reversal coordination | RECONCILIATION-05.1–05.4 → E2E-01.3; import, compare, approve, reverse and review |
| P4 — Local portfolio package | E2E-02.1–02.3; fresh disposable-schema/fixture and backend regression proof | Packaged frontend and all previous browser/accessibility journeys rerun |

The inbox prerequisite does not move M2's security/queue behavior ahead of M1. P1 ledger reversal initially has no invoice relations; P3 extends the shared atomic adapter and existing UI before reconciliation is exposed. M4 is an ownership module, not a late-only UI phase. Each P0–P4 exit requires DB, backend, frontend and a real integrated journey; mocks alone do not close it. See [phases.md](phases.md) for scope, routing and gates.

## 5. SETUP — Workspace, infrastructure definition, contracts, gateway

### SETUP-01.1 — Record toolchain and workspace configuration
- [x] **Goal / dependency:** After A/B, establish actual package boundaries and an exact compatible version matrix; do not copy unsupported sample versions blindly.
- **Files:** Root `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json`, `.gitignore`; `docs/toolchain.md`; `tools/verification/workspace.test.mjs`.
- **Deliverable:** Reserve package locations/names `@project/api`, `@project/web`, `@project/contracts`, `@project/ui`; manifests arrive in the following owning setup tasks. Declare workspace member patterns, dependency-direction policy and task graph; check Node/pnpm and document versions. No secret values or application behavior.
- **Verification:** `node --test tools/verification/workspace.test.mjs` — succeeds with valid declared member patterns, pinned package manager and build task graph; it does not falsely require later package manifests to exist yet. Revalidate actual package links in SETUP-03.2.
- **Evidence (2026-11-11; integration updated 2026-11-12):** Branch `chore/setup-01-1-workspace`, based on `development` at `8da956a`; committed as `98c3b92`, merged into development at `2043b44`, and pushed with explicit user authorization. Added the listed configuration, toolchain document, and six verification tests; generated `pnpm-lock.yaml` using root `pnpm install` (exit 0). Observed Node 24.10.0 and pnpm 10.24.0; installed Turbo 2.11.10, TypeScript 5.9.3, and YAML 2.9.1. Initial test run failed 6/6 because configuration/tool dependencies did not exist; GREEN command exited 0: 6 passed, 0 failed, 0 skipped. Rechecked after the harness installation: 6/6 passed. This is tooling evidence, not application readiness.
- **Scope ruling:** The user-approved setup uses root pnpm installation with npm backend script invocation. Later schema/migration gates and infrastructure startup remain separate. No SETUP-03 work is authorized by this continuation.

### SETUP-01.2 — Create the API compilation and Jest harness
- [x] **Goal / dependency:** SETUP-01.1; make backend checks real before feature work.
- **Files:** `apps/api/package.json`, `tsconfig.json`, `tsconfig.build.json`, `nest-cli.json`, `jest.config.cjs`, `eslint.config.mjs`, `src/app.module.ts`, `test/harness.spec.ts`.
- **Deliverable:** Strict Nest compilation; declared build/typecheck/lint/test scripts; unit and integration spec discovery; a real module-container smoke test. No feature placeholders counted as completed behavior.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/harness.spec.ts` — module boot succeeds; also `npm --prefix apps/api run typecheck`.
- **Evidence (2026-11-12):** `chore/setup-01-harnesses` from development `2043b44`; committed with SETUP-01.3 as `3df9279`, merged into development at `9c5d2d0`, and pushed. RED failed with TS2307 for absent AppModule; GREEN initialized/resolved/closed the real Nest container, 1/1 test passed. API typecheck, production compilation, ESLint and full Jest discovery all exited 0; exact harness command rechecked after the final dependency install, 1/1 passed. Windows execution used `npm.cmd` to preserve the `--` separator. Backend architect/reviewer found no blockers; an explicit nonexistent-test probe exited 1. Build emits AppModule and its map only, excluding tests. No HTTP listener, application services, contracts, persistence or security behavior was added. `build`/`dev` use the installed TypeScript compiler; Nest CLI metadata is reserved for the later bootstrap.

### SETUP-01.3 — Create frontend and browser-test harnesses
- [x] **Goal / dependency:** SETUP-01.1; provide one compilable Next app and reusable UI package.
- **Files:** `apps/web/package.json`, `next.config.ts`, `tsconfig.json`, `vitest.config.ts`, `src/app/layout.tsx`, `src/app/page.tsx`; `packages/ui/package.json`, `src/index.ts`; root `playwright.config.ts`; `apps/web/src/app/page.test.tsx`.
- **Deliverable:** Local typecheck/build/lint scripts, Vitest/RTL/MSW and root Playwright dependencies; semantic UI tokens and one exported primitive; route smoke test. Declare shared packages explicitly and avoid duplicate React runtimes.
- **Verification:** `pnpm --filter @project/web exec vitest run src/app/page.test.tsx` — route renders; also `pnpm --filter @project/web run build`.
- **Evidence (2026-11-12):** Same harness branch. RED failed on the absent shared UI export; GREEN passed 3 tests (route, Surface semantics/attributes, real MSW interception). Required Next production build exited 0 and prerendered `/`. Web and UI typecheck/lint exited 0. Typecheck generates Next route definitions before checking; generated next-env.d.ts stays ignored. `PLAYWRIGHT_CHANNEL=chrome pnpm exec playwright test tests/e2e/foundation.spec.ts` passed 2/2 using the installed Chrome and an owned loopback production server; desktop (1280px) and narrow (390px) screenshots were visually inspected, with no overflow or page errors. The channel is optional; default Playwright Chromium remains supported when installed. Strict premium static audit reported 0 findings. Frontend standards/a11y review found no blockers. Static foundation only: no financial data, BFF, auth, inactive actions, network providers, or feature screens. Browser API readiness is deferred to the actual HTTP bootstrap task.
- **Environment ruling:** Root `.npmrc` places this repository's npm/pnpm caches on D after C-drive ENOSPC interrupted installation. Task processes also use `.superpowers/tmp` on D. Root install completed successfully with the pinned versions. Latest MSW's transitive CLI dependency required a newer Node patch, so MSW 2.12.3 was selected for Node 24.10 compatibility; engine checks remain enabled. No unrelated user cache was deleted.

### SETUP-02 — Define the disposable local service environment
- [x] **Goal / dependency:** SETUP-01.1 and B; define PostgreSQL/Redis services without starting them in this planning phase.
- **Files:** `docker-compose.yml`, `.env.example`, `tools/verification/compose.test.mjs`.
- **Deliverable:** Proposed PostgreSQL 16/Redis 7.2 targets pinned to checked patch/digests; health checks, test-only database naming, loopback ports and isolated volumes; documented variable names without usable credentials. No app containers yet.
- **Verification:** `docker compose config --quiet` and `node --test tools/verification/compose.test.mjs` — valid configuration, bounded exposure, distinct test data location. Future startup requires explicit execution/environment authorization.
- **Evidence (2026-11-12):** Branch `chore/setup-02-local-services` was created from latest development `9c5d2d0` after the Setup 1 merge/push. Official PostgreSQL 16.15/Alpine 3.24 and Redis 7.2.17/Alpine 3.22 manifest-index digests were reverified against Docker's registry, including linux/amd64 and linux/arm64. RED policy suite failed 6/6 before the configuration existed; GREEN passed 6/6 with 0 skipped. Docker Compose v2.32.4 accepted `docker compose config --quiet` (exit 0), with `.env.example` selected and a process-only nonsecret validation marker. Tests parse both source YAML and normalized real Compose output, assert loopback ports/owned test volumes/health probes, reject missing or empty password, and check empty environment-variable examples. Bounded architecture/review found no blockers. No image pulls, container startup, database connection, schema or migration execution occurred.
- **Limits:** This is configuration verification, not database/queue runtime readiness. The initialization account is a disposable test superuser; later runtime access requires a separate restricted role. Fixed project names identify one owned test stack; concurrent disposable runs need separately owned project namespaces in their future harness. Never delete/reset shared resources automatically.

### SETUP-03.1 — Publish exact-money and common transport contracts
- [x] **Goal / dependency:** SETUP-01.1; establish serialization and public contract exports.
- **Files:** `packages/contracts/package.json`, `tsconfig.json`, `src/money.ts`, `pagination.ts`, `problem.ts`, `index.ts`, `src/common.test.ts`.
- **Deliverable:** Money strings reject exponents, extra decimals, nonfinite and out-of-range values; canonical output has two decimals. Pagination defaults 1/20, maximum limit 100; RFC-9457 extensions and success/list metadata. Explicit package exports work in both API and Next production builds.
- **Verification:** `pnpm --filter @project/contracts exec vitest run src/common.test.ts` — boundary-value cases pass; also `pnpm --filter @project/contracts run typecheck`.
- **Evidence (2026-11-12):** Branch `chore/setup-03-1-common-contracts` from latest development `1b6d5d9`. Root pnpm install exited 0 and generated the lockfile change. Initial RED failed on the absent public index; GREEN passed 73 common-contract tests. Typecheck, ESLint and tsup dual ESM/CJS/declaration build exited 0. `pnpm --filter @project/contracts run verify:exports` compiled real .mts/.cts consumers and passed 3 Node export tests, including private-subpath rejection. Bounded review identified oversized/inconsistent list acceptance; three explicit regression cases failed before the fix and the whole suite passed afterward. Runtime dependencies are Zod only. No API/web dependencies, endpoint/domain schemas, persistence, migrations or infrastructure were changed.
- **Contract rulings:** Leading-zero input normalizes rather than introducing an extra financial rejection rule; negative zero serializes as 0.00. Common money is signed/zero-capable; positive/nonzero domain rules remain SETUP-03.2. Pagination fields live in meta, empty results have pages 0, and list length cannot exceed limit/total. Field errors use path/code/message with an empty path allowed for root errors. Correlation IDs are safe 1–128-character tokens; problem schemas permit the named project extensions, not arbitrary diagnostics. See packages/contracts/README.md. The package stays private/workspace-based despite the toolkit's separate-repository publication example. Actual API/Next consumer builds remain SETUP-03.2.

### SETUP-03.2 — Publish the domain transport contracts
- [x] **Goal / dependency:** SETUP-03.1; serialize architecture §7.1 without ORM leakage.
- **Files:** `packages/contracts/src/ledger.ts`, `ingestion.ts`, `reconciliation.ts`, `index.ts`, `domain.test.ts`; consuming API/web manifests and build configuration.
- **Deliverable:** All named API request/response schemas; settled-only required financial fields; optional references; per-row import result; candidate evidence without scores; immutable resource/actor fields excluded from input. Unknown fields rejected at the correct envelope/row boundary.
- **Verification:** `pnpm --filter @project/contracts exec vitest run src/domain.test.ts` — known examples accepted, invalid enum/shape/identity fields rejected, pending events need no settlement timestamp. Also `npm --prefix apps/api run build` and `pnpm --filter @project/web run build` verify actual cross-package runtime/module consumption, not just TS aliases.
- **Evidence (2026-11-12):** `chore/setup-03-2-domain-contracts` from development `d99dd94`. RED failed 41/41 on absent schemas; final domain suite passed 53/53 and full common/domain suite passed 126/126. Contracts typecheck/build/ESLint and 3 compiled-export tests exited 0. Root pnpm install updated only the real API/web workspace links. Required API build compiled/executed a test-only CommonJS consumer; required web build compiled the actual app plus an isolated Next production fixture that parses a settled event during prerender and verifies canonical output in HTML. API regression passed 1/1; web regression passed 3/3; API/web typecheck and lint, and workspace 6/6 passed. Bounded contract review found no blockers. Public application modules/screens, endpoints, database schemas, migrations and infrastructure were not changed.
- **Contract rulings:** Invoice envelope records remain unknown until per-row validation, preserving partial outcomes; import results use ordered 1-based rows and checked lower-case outcome counts. Optional blank references normalize absent on input and explicit null on output. Actor attribution is a bounded trusted string, not UUID input. Common primitive definitions prevent cycles/duplication. Request/response money schemas remain distinct. Unknown event types remain valid ignored candidates, not a promise of processing effects. Signature verification, raw body-size limits, transaction/financial invariants, authorization and disclosure sanitization remain later tasks. Build fixtures are test-only, outside production source/output; direct builds require contracts built first.

### SETUP-04 — Add the database provider and safe test harness
- [x] **VERIFIED — Goal / dependency:** SETUP-01.2, SETUP-02; establish owned pooling and a disposable DB boundary before tables. Integrated into local development at `e8267a1`.
- **Files:** `apps/api/src/database/database.module.ts`, `database.provider.ts`, `financial-unit-of-work.port.ts`; `drizzle.config.ts`; `test/database-harness.ts`, `test/database-health.int.spec.ts`; API package scripts.
- **Deliverable:** ConfigService-managed pool, graceful close, parameterized health probe, db:generate/db:migrate scripts, migration-role separation, and test harness that refuses non-test targets. Port exports clean atomic-operation shapes. No migration application without C.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/database-health.int.spec.ts` — authorized disposable DB connects/closes; unsafe target configuration is refused.
- **VERIFIED (2026-11-12):** Zero-schema pool/module, parameterized probe, sanitized lifecycle errors, strict read-only test boundary, and semantic unit-of-work port implemented and reviewed. Fresh passing evidence: 22/22 unit tests; required real PostgreSQL integration 2/2; full API 24/24; typecheck/lint/build; workspace/Compose 12/12. The integration asserts parameter binding, graceful idempotent pool closure, ORM query rejection after closure, and refusal of a non-test target. Earlier missing-target verification intentionally failed rather than skipping; Docker was subsequently available and the real proof passed. See the current handoff for the retained/stopped test resources, storage decisions, log locations and subsequent Git integration. Offline generation and separately guarded migration-role configuration exist, but no generation or migration was executed; schema/privilege execution remains separately gated.

### SETUP-05.1 — Add request context and raw-byte capture
- [x] **VERIFIED - Goal / dependency:** SETUP-01.2, SETUP-03.1.
- **Files:** `apps/api/src/main.ts`, `interfaces/request-context.interface.ts`, `middleware/correlation-id.middleware.ts`, `test/request-boundary.spec.ts`.
- **Deliverable:** Bounded correlation IDs, safe generation/response header, native raw-body capture, body-size limits; no duplicate parser. Exact signed bytes remain available before guard validation.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/request-boundary.spec.ts` — original whitespace/Unicode bytes survive capture; invalid IDs and oversized bodies have safe outcomes.
- **Evidence (2026-11-12):** The native boundary suite passed 23/23. Whitespace/Unicode bytes survive before guards, exact 256 KiB succeeds, oversized ASCII/multibyte JSON is refused, malformed JSON has safe correlation/messages, and compressed bodies are rejected. Matching Express adapter pinned; actual compiled loopback bootstrap smoke passed. See current handoff for regression/review evidence.

### SETUP-05.2 — Add response and logging interceptors
- [x] **VERIFIED - Goal / dependency:** SETUP-05.1, SETUP-03.1.
- **Files:** `apps/api/src/interceptors/response.interceptor.ts`, `logging.interceptor.ts`, `gateway.module.ts`; `test/interceptors.spec.ts`.
- **Deliverable:** Global APP_INTERCEPTOR wiring, single success envelope, pagination metadata, correlation-aware sanitized logs; problems are never wrapped as success.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/interceptors.spec.ts` — no duplicate envelope; no token/raw-body/secret content logged.
- **Evidence (2026-11-12):** The globally composed interceptor suite passed 11/11. Plain/prewrapped data receives one envelope, pagination and stale IDs are handled, inconsistent pagination fails safely, problems/thrown errors/no-content bypass wrapping, and logs omit payload/header/query/path values. Full API 58/58, typecheck/lint/build and workspace/Compose 12/12 passed. Global exception filtering remains SETUP-06.2.

### SETUP-06.1 — Add local operator authentication and authorization
- [x] **VERIFIED - Goal / dependency:** A confirms architecture §9.1; SETUP-05.1.
- **Files:** `apps/api/src/guards/auth-n.guard.ts`, `auth-z.guard.ts`; `decorators/auth-n.decorator.ts`, `auth-z.decorator.ts`, `current-user.decorator.ts`, `public.decorator.ts`; `interfaces/actor-context.interface.ts`; `test/operator-auth.spec.ts`.
- **Deliverable:** Verify configured issuer/audience/signature/expiry; resolve fixed demo actor/capabilities; global AuthN then AuthZ; public route metadata is explicit. No login, refresh, registration, browser token storage, or client actor-header trust.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/operator-auth.spec.ts` — missing/expired/wrong-audience credentials denied; missing capability forbidden; body/header identity cannot escalate authority.
- **Evidence (2026-11-19):** Fresh JWT/config HTTP 29/29 and capability unit 24/24 passed; full API 111/111 including real PostgreSQL; typecheck/lint/build; workspace/Compose 12/12; direct compiled startup and missing-secret refusal. Independent review approved. The initial capability slice is committed at d29452b; the remaining implementation/docs are deliberately uncommitted. See current handoff for configuration, review minors and resource details.

### SETUP-06.2 — Add validation, problems, route metadata, and health
- [x] **Goal / dependency:** SETUP-04, SETUP-05.2, SETUP-06.1.
- **Files:** `apps/api/src/pipes/validation.pipe.ts`, `required.pipe.ts` only if needed; `filters/exceptions.filter.ts`; `decorators/api-route.decorator.ts`, `api-pagination.decorator.ts`; `operations/health.controller.ts`; `test/gateway-http.spec.ts`.
- **Deliverable:** Global strict validation and APP_FILTER; RFC-9457 status/content type and safe details; documentation metadata; minimal GET `/v1/health`. No unused multipart decorator. Configure import-envelope exception to recursive whole-batch validation without bypassing per-row validation later.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/gateway-http.spec.ts` — 400/401/403/503 contract and correlation hold; no raw stack/SQL; health exposes no credentials.

## 6. Shared schema prerequisite — INGESTION-01

### P1-REVIEW-01 - Review the existing schema before implementation
- [x] **Review deliverable:** Concrete [P1 schema approval package](p1-schema-review.md), based on the existing architecture; read-only architect and independent database-verifier audit complete.
- [x] **User schema approval:** Received in reply to the concrete approval request; implementation authorized. Migration execution remains separate.
- **Files:** `docs/p1-schema-review.md`, this task/handoff register and `docs/phases.md`.
- **Verification:** Static scope/column/index/FK/constraint/privilege/dependency review; local document/version/link/whitespace checks. No SQL generated or database behavior claimed.
- **Next dependency:** INGESTION-01 is implemented offline; applying its reviewed SQL/privileges to the named test target remains separately gated.

### INGESTION-01 — Define the durable inbox schema first
- [x] **Goal / dependency:** SETUP-04, SETUP-03.2; schema approval A/C.
- **Files:** `apps/api/src/database/schema/webhook-events.schema.ts`, `schema/index.ts`; generated `apps/api/drizzle/` artifacts; `test/inbox-schema.int.spec.ts`.
- **Deliverable:** Every architecture §5.4 column, including processing_version; immutable event identity/content, status and due-work indexes, uniqueness, nonnegative counters; explicit exports and reviewed generated SQL. This precedes the ledger's source-event FK.
- **Verification:** `npm --prefix apps/api run db:generate`; after C-authorized application to the disposable DB, `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/inbox-schema.int.spec.ts` — duplicate identity and forbidden payload mutation fail.

- [x] Schema/export, generated 0000 and custom 0001/metadata prepared.
- [x] Offline boundary tests, unit regression, build/type/lint and no-drift generation passed.
- [x] Independent static SQL review and fingerprinted execution package complete.
- [x] Gate C approval, actual migration/role application and PostgreSQL suite: final full 157/157 across 12 suites.
- **Status:** VERIFIED (2026-12-02). [Concrete execution package](ingestion-01-migration-review.md).

## 7. M1 — Double-entry ledger engine

### LEDGER-01.1 — Define accounts and journals
- [x] **Goal / dependency:** INGESTION-01; schema approval A/C.
- **Files:** `apps/api/src/database/schema/accounts.schema.ts`, `journal-entries.schema.ts`, `schema/index.ts`; generated migrations; `test/journal-schema.int.spec.ts`.
- **Deliverable:** Architecture §5.3/5.5 columns, USD/sign/precision/kind checks, fixed account codes, source-event/external-payment/reversal uniqueness, RESTRICT FKs and query indexes. Do not silently substitute rounding numeric(18,2).
- **Verification:** `npm --prefix apps/api run db:generate`; after reviewed test migration, `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/journal-schema.int.spec.ts` — kind/identity/precision violations rejected.

- **Status (2026-12-02): VERIFIED.** Concrete package approved and applied to its
  fresh owned test target. Full API: 14 suites, 209/209 passed, zero skips, exit 0;
  includes 49 new journal engine cases. Target stopped, volume retained.
- [x] Approved schema implemented; SQL generated/reviewed; type/lint/build/unit and runner guards pass.
- [x] Apply reviewed test-target package after Gate C execution approval.
- [x] Observe passing journal-schema.int.spec.ts and full real-DB API suite.

### LEDGER-01.2 — Define postings and immutable history protections
- [x] **Goal / dependency:** LEDGER-01.1.
- **Files:** `apps/api/src/database/schema/postings.schema.ts`, `schema/index.ts`; reviewed `apps/api/drizzle/` posting/protection migration; `test/ledger-immutability.int.spec.ts`.
- **Deliverable:** Signed exact amount checks; unique entry/account pair; indexed RESTRICT relations; journal/posting UPDATE/DELETE engine blocks; runtime account and TRUNCATE/DDL restrictions. Controlled two-account initializer is not a public CRUD API.
- **Verification:** `npm --prefix apps/api run db:generate`; after C, `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/ledger-immutability.int.spec.ts` — runtime mutations/deletes/truncate and invalid precision fail.

- **Status (2026-12-02): VERIFIED.** Reviewed package execution approved and
  applied on the fresh owned target. Actual full API: 16 suites, 228/228 tests,
  zero skips, 12.604s, exit 0. PostgreSQL stopped, volume retained.
- [x] Postings, immutable-history migration, prepared tests and reviewed execution package.
- [x] Separate Gate C execution authority and actual PostgreSQL verification.

### LEDGER-01.3 — Enforce deferred completeness and exact reversal
- [x] **Goal / dependency:** LEDGER-01.2; reviewed migration owner only.
- **Files:** Reviewed `apps/api/drizzle/` invariant migration; `apps/api/test/ledger-balance.int.spec.ts`, `ledger-reversal-invariant.int.spec.ts`.
- **Deliverable:** Header and posting insertion trigger coverage; exactly two correct account/sign legs and zero sum; exact inverse reversal of a PAYMENT; one reversal only. Existing completed journals cannot gain new legs. Review schema with the database verifier before applying.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/ledger-balance.int.spec.ts test/ledger-reversal-invariant.int.spec.ts` — empty/one-leg/imbalanced/wrong-account/later-append and reversal-of-reversal cases roll back in PostgreSQL.

- **Status (2026-12-03): VERIFIED.** Concrete reviewed package approved and
  applied on its fresh owned target. Actual full API: 18 suites, 251/251 passed,
  zero skips, 51.355s, exit 0. Includes 23 new deferred balance/reversal cases;
  target stopped and retained. No successful financial commit/concurrency claim.
- [x] Approved invariants implemented; prepared tests, package and static review.
- [x] Separate Gate C execution authority and actual PostgreSQL verification.

### LEDGER-02.1 — Implement immutable ledger repositories and projections
- [x] **Goal / dependency:** LEDGER-01.3, SETUP-03.2.
- **Files:** `apps/api/src/ledger/domain/ledger.port.ts`, `ledger.repository.port.ts`; `database/repositories/accounts.repository.ts`, `journal-entries.repository.ts`; `test/ledger-repositories.int.spec.ts`.
- **Deliverable:** Symbol-bound ports; paginated account/journal/detail projections; signed net-debit balance; original/reversal relationships; exact string mapping. No generic ledger update/delete methods or ORM types outside infrastructure.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/ledger-repositories.int.spec.ts` — pagination/order, exact balances, missing-resource and mapping cases pass.

- **Status (2026-12-03): VERIFIED.** Six real-PostgreSQL repository cases passed;
  full API 20 suites, 269/269; unit 144/144; contracts 141/141; type/lint/API and both
  Next consumer builds passed. See [verification evidence](ledger-02.1-verification.md)
  for aggregate-output correction and populated-owner/runtime-empty evidence limits.

### LEDGER-02.2 — Implement the atomic financial unit of work
- [x] **Goal / dependency:** LEDGER-02.1, SETUP-04.
- **Files:** `apps/api/src/database/repositories/financial-unit-of-work.ts`, `database.module.ts`; `test/financial-unit-of-work.int.spec.ts`.
- **Deliverable:** SERIALIZABLE writes and whole-transaction retry maximum three; lock-order contract; rollback; typed exception mapping; post-settlement and reversal result shapes. Include consistent accepted-event completion with a controlled fixture settlement in the same financial transaction, so P1 fixtures do not need M2's future producer/queue. General worker due/retry/version coordination remains M2 work. Reserve a semantic reconciliation-coordination operation for M3, with no imported reconciliation schema until it exists.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/financial-unit-of-work.int.spec.ts` — injected retryable failure retries whole unit, exhaustion maps safely, partial entries never survive.

- **Status (2026-12-04): VERIFIED.** SQL/grants and explicit precision mapping
  approved; final unchanged-SQL rerun passed 281 baseline plus 14 real UOW cases
  (295 total across 22 suites),zero skips,exit0. Earlier failed runs retained as
  history in [execution review](ledger-02.2-migration-review.md); all owned targets
  stopped/retained. Actual durable commits, races and rollback/COMMIT checks passed.
- [x] Atomic implementation/capability, tests, reviewed package and offline checks.
- [x] Approve new execution package and explicit timestamp precision mapping.
- [x] Observe passing baseline plus real runtime UOW PostgreSQL verification.

### LEDGER-03.1 — Implement PostSettledPayment
- [x] **Goal / dependency:** LEDGER-02.2.
- **Files:** `apps/api/src/ledger/domain/money.ts`, `exceptions.ts`; `application/post-settled-payment.ts`; `application/post-settled-payment.spec.ts`.
- **Deliverable:** Trusted settled-event input, strict exact-cent validation, fixed bank debit/unapplied-receipts credit mapping, idempotent existing-result projection. Accept no arbitrary posting arrays from an HTTP client.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath src/ledger/application/post-settled-payment.spec.ts` — exact 0.10/0.20, bad precision/currency/sign, and existing-settlement cases pass.

- **Status (2026-12-04): VERIFIED.** New use case and shared pure mapping;
  existing typed failures reused. Focused 26 tests/type/lint/build passed. Actual
  PostgreSQL307 baseline plus 15 runtime cases (322 total),zero skips,exit0;
  includes real application DI/commit/replay. Same SQL/grants; isolated test-network
  allocation correction preserved existing resources. See
  [qualified evidence](ledger-03.1-verification.md). No public endpoint/module yet.

### LEDGER-03.2 — Implement ReversePayment
- [ ] **Goal / dependency:** LEDGER-03.1.
- **Files:** `apps/api/src/ledger/application/reverse-payment.ts`, `reverse-payment.spec.ts`; `test/reversal-concurrency.int.spec.ts`.
- **Deliverable:** Verified actor, original PAYMENT, required reason, exact inverse; repeated same reason returns original reversal; changed reason conflicts; reversal-of-reversal rejected. No invoice behavior claimed before M3.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath src/ledger/application/reverse-payment.spec.ts test/reversal-concurrency.int.spec.ts` — concurrent calls create one reversal and preserve original data.

### LEDGER-03.3 — Implement read use cases
- [ ] **Goal / dependency:** LEDGER-02.1.
- **Files:** `apps/api/src/ledger/application/read-ledger.ts`, `read-ledger.spec.ts`.
- **Deliverable:** Bounded filters, account views, journal summaries/details, typed not-found errors; show positive payment magnitude separately from zero-sum posting totals.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath src/ledger/application/read-ledger.spec.ts` — correct limits, missing IDs, reversal projection, and signed balance interpretation.

### LEDGER-04.1 — Add ledger DTO and OpenAPI parity
- [ ] **Goal / dependency:** LEDGER-03.1–03.3, SETUP-06.2.
- **Files:** `apps/api/src/ledger/dto/ledger-query.dto.ts`, `reversal.dto.ts`, `ledger-response.dto.ts`; `test/ledger-dto.spec.ts`.
- **Deliverable:** Shared-contract parity, UUID/enum/page validation, nonblank bounded reason, exact string response docs; no actor or account assignment in mutation input.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/ledger-dto.spec.ts` — overposting and blank reasons rejected; wire examples match contracts.

### LEDGER-04.2 — Implement the ledger controllers
- [ ] **Goal / dependency:** LEDGER-04.1, SETUP-06.1.
- **Files:** `apps/api/src/ledger/ledger.controller.ts`; `test/ledger-http.spec.ts`.
- **Deliverable:** Four architecture ledger endpoints with required capabilities, exact 200/201 duplicate semantics and RFC problems. Boundary tests use a test module with explicit use-case providers. No repository access from controller.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/ledger-http.spec.ts` — routes, denied credentials/capabilities, not-found, and repeated reversal behavior.

### LEDGER-04.3 — Compose and verify LedgerModule
- [ ] **Goal / dependency:** LEDGER-04.2.
- **Files:** `apps/api/src/ledger/ledger.module.ts`, `app.module.ts`; `test/ledger-module.int.spec.ts`.
- **Deliverable:** Symbol bindings, controller/use-case/repository composition and narrow public module exports. Verify real provider wiring against the disposable database rather than relying only on mocked HTTP tests.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/ledger-module.int.spec.ts` and `npm --prefix apps/api run build` — actual module resolves and ledger read/reversal use cases work through its providers.

## 8. M2 — Security, durable ingestion, and queue delivery

### INGESTION-02.1 — Implement inbox acceptance and due-work repository
- [ ] **Goal / dependency:** INGESTION-01, LEDGER-04.3.
- **Files:** `apps/api/src/ingestion/domain/webhook-events.repository.port.ts`; `database/repositories/webhook-events.repository.ts`; `test/inbox-repository.int.spec.ts`.
- **Deliverable:** Atomic insert-or-read by provider/event identity; same-hash duplicate versus conflict; paginated outcomes and due rows; immutable payload; verified identity/context only. No Redis dependency for accepted-work ownership.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/inbox-repository.int.spec.ts` — concurrent acceptance preserves one row and conflicts do not mutate it.

### INGESTION-02.2 — Implement guarded processing-state updates
- [ ] **Goal / dependency:** INGESTION-02.1.
- **Files:** `apps/api/src/database/repositories/webhook-events.repository.ts`; `test/inbox-state-races.int.spec.ts`.
- **Deliverable:** Locked terminal/due checks; version-conditioned failure recording after rollback; counters/due times; retryable FAILED→PENDING reset/version increment. A stale failure cannot overwrite completion or a new retry cycle.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/inbox-state-races.int.spec.ts` — old failure/new success, manual retry/old worker, and premature duplicate delivery cases pass.

### INGESTION-03.1 — Implement the simulator HMAC boundary
- [ ] **Goal / dependency:** SETUP-05.1, SETUP-03.2, INGESTION-02.1.
- **Files:** `apps/api/src/guards/hmac-signature.guard.ts`; `ingestion/adapters/simulator-event.adapter.ts`; `test/hmac-signature.spec.ts`.
- **Deliverable:** ASCII timestamp + period byte + original body bytes; strict milliseconds and ±300-second window; lowercase hex/length checks and timing-safe digest comparison; validated canonical event hash; no default secret.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/hmac-signature.spec.ts` — byte mutation, Unicode/whitespace, malformed/multiple headers, boundary timestamps, missing secret, and semantic-hash stability.

### INGESTION-03.2 — Implement queue adapter and bounded dispatcher
- [ ] **Goal / dependency:** INGESTION-02.2, SETUP-02, INGESTION-03.1.
- **Files:** `apps/api/src/ingestion/adapters/bullmq.adapter.ts`; `domain/queue.port.ts`; `application/dispatch-due-events.ts`; `test/dispatcher.int.spec.ts`.
- **Deliverable:** Constructor-injected configured Redis/BullMQ connection; bounded due-page scans; queue payload is inbox ID; queue failures leave due work recoverable. Any duplicate suppression has bounded TTL and cannot mark work completed or suppress redispatch indefinitely; stable job IDs must permit later due/manual-retry cycles.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/dispatcher.int.spec.ts` — unavailable Redis, duplicate enqueue, completed-job reuse, and later due-cycle delivery work safely.

### INGESTION-03.3 — Implement atomic settled-event processing
- [ ] **Goal / dependency:** INGESTION-03.2, LEDGER-03.1, LEDGER-02.2.
- **Files:** `apps/api/src/ingestion/application/process-event.ts`; `database/repositories/financial-unit-of-work.ts`; `test/event-processing.int.spec.ts`.
- **Deliverable:** Lock inbox, recheck terminal state/due time, read authoritative payload; journal+postings+COMPLETED commit together; pending/failed/unsupported provider types become IGNORED. No early financial success event.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/event-processing.int.spec.ts` — precommit rollback and postcommit redelivery preserve one entry; ignored events create none.

### INGESTION-03.4 — Resolve repeated settlement identities
- [ ] **Goal / dependency:** INGESTION-03.3.
- **Files:** `apps/api/src/ingestion/application/process-event.ts`; `test/settlement-identity.int.spec.ts`.
- **Deliverable:** On concurrent external-payment unique collision, roll back, reload winner, compare canonical amount/currency/reference/payer/time, then complete against its existing result or record permanent PAYMENT_CONTENT_CONFLICT. Do not retry all unique violations as transient failures.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/settlement-identity.int.spec.ts` — different event IDs/same payment create one journal; changed content creates no second credit.

### INGESTION-03.5 — Implement durable retry policy
- [ ] **Goal / dependency:** INGESTION-03.4, INGESTION-02.2.
- **Files:** `apps/api/src/ingestion/application/retry-policy.ts`, `retry-failed-event.ts`; `test/processing-retry.spec.ts`, `test/processing-retry.int.spec.ts`.
- **Deliverable:** Five recorded logical attempts/cycle, 1/2/4/8-second delays with bounded jitter, authoritative inbox version/due-time guards, separate safe postrollback failure recording, terminal permanent errors, and explicit eligible manual retry. Do not layer a second autonomous BullMQ retry budget over this policy.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/processing-retry.spec.ts test/processing-retry.int.spec.ts` — fake-clock boundaries, exhaustion, stale failure, forbidden retry, and duplicate pending retry outcomes.

### INGESTION-04.1 — Define and validate ingestion transport DTOs
- [ ] **Goal / dependency:** INGESTION-03.5, SETUP-03.2.
- **Files:** `apps/api/src/ingestion/dto/simulator-event.dto.ts`, `event-query.dto.ts`, `event-outcome.dto.ts`; `test/ingestion-dto.spec.ts`.
- **Deliverable:** Architecture §7.1 parity, settled-only required fields, unknown-field rejection, status/page validation, safe retryability/outcome projection. Signature validation still executes on raw bytes before these DTO pipes.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/ingestion-dto.spec.ts` — pending events need no fake settled time; malformed settled data fails; no payload/secrets in output.

### INGESTION-04.2 — Implement webhook and processing controllers
- [ ] **Goal / dependency:** INGESTION-04.1, SETUP-06.2.
- **Files:** `apps/api/src/ingestion/webhook.controller.ts`, `ingestion.controller.ts`; `test/ingestion-http.spec.ts`.
- **Deliverable:** Four architecture ingestion routes; public operator exemption does not bypass HMAC; 202 only after inbox persistence; duplicate200/conflict409; processing read/retry capabilities. Test module declares explicit use-case providers.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/ingestion-http.spec.ts` — all route statuses/auth boundaries and durable acknowledgement semantics.

### INGESTION-04.3 — Compose ingestion and the worker entry point
- [ ] **Goal / dependency:** INGESTION-04.2, LEDGER-04.3.
- **Files:** `apps/api/src/ingestion/ingestion.module.ts`, `src/worker.ts`, `src/app.module.ts`; `test/ingestion-module.int.spec.ts`.
- **Deliverable:** Actual inbox/queue/use-case bindings; separate HTTP and worker bootstraps; graceful queue/pool close; public ledger imports only, with no second transaction boundary around settlement processing.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/ingestion-module.int.spec.ts` and `npm --prefix apps/api run build` — real module dispatch/process smoke test and shutdown pass in owned test services.

## 9. M3 — Structured invoices and reconciliation

### RECONCILIATION-01.1 — Define invoice schema and indexes
- [ ] **Goal / dependency:** M2 gate passed; A/C-approved schema.
- **Files:** `apps/api/src/database/schema/invoices.schema.ts`, `schema/index.ts`; generated migrations; `test/invoice-schema.int.spec.ts`.
- **Deliverable:** Architecture §5.7 columns, exact positive USD amount, trimmed case-sensitive number identity, optional reference, current allocation uniqueness, status-pointer consistency, RESTRICT FK and filter/candidate indexes. Imported business content immutable.
- **Verification:** `npm --prefix apps/api run db:generate`; after C, `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/invoice-schema.int.spec.ts` — identity/precision/status and competing-current-pointer checks.

### RECONCILIATION-01.2 — Define approval history and cross-record invariants
- [ ] **Goal / dependency:** RECONCILIATION-01.1.
- **Files:** `apps/api/src/database/schema/reconciliation-links.schema.ts`, `schema/index.ts`; reviewed generated/custom migration; `test/reconciliation-invariants.int.spec.ts`.
- **Deliverable:** Architecture §5.8 link schema, pair uniqueness, indexed RESTRICT FKs, append-only history. Deferred validation activates on invoice changes, new approvals, and reversal insertion. Current pointers require eligible equal-amount/currency payment and approval history; new links cannot target reversals. Keep old historical links after later reversal.
- **Verification:** `npm --prefix apps/api run db:generate`; after schema review/C, `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/reconciliation-invariants.int.spec.ts` — invalid pointer/link and uncoordinated reversal roll back.

### RECONCILIATION-02.1 — Implement invoice and history repositories
- [ ] **Goal / dependency:** RECONCILIATION-01.2.
- **Files:** `apps/api/src/reconciliation/domain/reconciliation.repository.port.ts`; `database/repositories/invoices.repository.ts`, `reconciliation-links.repository.ts`; `test/reconciliation-repositories.int.spec.ts`.
- **Deliverable:** Row import with content-hash duplicate/conflict results; bounded invoice/history queries; historical reversal validity; current allocation projection. No generic content update/delete or mutable approval-row methods.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/reconciliation-repositories.int.spec.ts` — duplicate import, content immutability, history preservation, and stable pagination.

### RECONCILIATION-02.2 — Implement candidate query and evidence projection
- [ ] **Goal / dependency:** RECONCILIATION-02.1, LEDGER-02.1.
- **Files:** `apps/api/src/database/repositories/reconciliation-candidates.repository.ts`; `test/candidate-query.int.spec.ts`.
- **Deliverable:** Exact amount/currency, unreversed PAYMENT, unallocated payment; no candidate for currently matched invoice; optional reference evidence and date difference. Order exact reference first, then absolute date distance, then ID; bound all results. Do not sum postings as payment amount.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/candidate-query.int.spec.ts` — missing/different references remain eligible, reversed/allocated excluded, ties stable.

### RECONCILIATION-03.1 — Implement per-row structured import
- [ ] **Goal / dependency:** RECONCILIATION-02.1, SETUP-03.2.
- **Files:** `apps/api/src/reconciliation/application/import-invoices.ts`, `import-invoices.spec.ts`; `test/invoice-import.int.spec.ts`.
- **Deliverable:** 1–100-row envelope; independent row validation and atomic import; ordered CREATED/DUPLICATE/CONFLICT/INVALID outcomes with counts; no invoice edit, revenue posting, or required reference. Recover identical retries without replacement.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath src/reconciliation/application/import-invoices.spec.ts test/invoice-import.int.spec.ts` — valid+invalid mixed batch imports valid rows, preserves row numbers, and reports conflict safely.

### RECONCILIATION-03.2 — Implement candidate and history read workflows
- [ ] **Goal / dependency:** RECONCILIATION-02.2.
- **Files:** `apps/api/src/reconciliation/application/find-candidates.ts`, `read-invoices.ts`, `read-match-history.ts`; `test/reconciliation-reads.spec.ts`.
- **Deliverable:** Explicit missing invoice, empty candidates, bounded pagination, explainable reference/date facts and historical approval status; no score, match side effect, or vendor/date eligibility cutoff.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/reconciliation-reads.spec.ts` — empty/ambiguous results, optional reference and historical validity project correctly.

### RECONCILIATION-03.3 — Implement atomic human match approval
- [ ] **Goal / dependency:** RECONCILIATION-03.2, LEDGER-02.2.
- **Files:** `apps/api/src/reconciliation/application/approve-match.ts`; `database/repositories/financial-unit-of-work.ts`; `test/match-approval.int.spec.ts`.
- **Deliverable:** Lock journal then invoice; recheck unreversed kind, amount/currency and free allocation; append approval and update pointer/status atomically. Identical active pair returns existing result; missing/different reference never blocks; no additional ledger entry.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/match-approval.int.spec.ts` — two invoices/one payment, one invoice/two payments, repeated pair, mismatched currency/amount and changed reference cases.

### RECONCILIATION-03.4 — Complete reversal coordination with invoice history
- [ ] **Goal / dependency:** RECONCILIATION-03.3, LEDGER-03.2.
- **Files:** `apps/api/src/database/repositories/financial-unit-of-work.ts`; `test/reversal-match-races.int.spec.ts`.
- **Deliverable:** Same lock order for reversal and approval; exact reverse plus clear current pointer/set NEEDS_REVIEW in one transaction; retain approval history; exclude reversed payment from candidates; permit later manual match to another eligible payment. No cross-module internal imports.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/reversal-match-races.int.spec.ts` — both controlled interleavings preserve invariants; history survives; no automatic match appears.

### RECONCILIATION-04.1 — Define import, approval, and read DTOs
- [ ] **Goal / dependency:** RECONCILIATION-03.4.
- **Files:** `apps/api/src/reconciliation/dto/invoice-import.dto.ts`, `invoice-query.dto.ts`, `approval.dto.ts`, `reconciliation-response.dto.ts`; `test/reconciliation-dto.spec.ts`.
- **Deliverable:** Envelope-only global batch validation and explicit per-row validation; exact shared DTO parity, UUID/page/status limits, safe per-row field errors; optional reference. Document partial success accurately in Swagger.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/reconciliation-dto.spec.ts` — one invalid nested row does not throw whole-batch400; invalid envelope does.

### RECONCILIATION-04.2 — Implement reconciliation controllers
- [ ] **Goal / dependency:** RECONCILIATION-04.1.
- **Files:** `apps/api/src/reconciliation/invoices.controller.ts`, `reconciliation.controller.ts`; `test/reconciliation-http.spec.ts`.
- **Deliverable:** Six architecture invoice/reconciliation endpoints, capabilities, OpenAPI shapes, per-row import200, approval201/duplicate200 and safe conflict409; test module uses explicit application providers.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/reconciliation-http.spec.ts` — all six contracts/auth cases and reference-less approval.

### RECONCILIATION-04.3 — Compose reconciliation and the complete domain graph
- [ ] **Goal / dependency:** RECONCILIATION-04.2, INGESTION-04.3.
- **Files:** `apps/api/src/reconciliation/reconciliation.module.ts`, `app.module.ts`, `database/database.module.ts`; `test/reconciliation-module.int.spec.ts`.
- **Deliverable:** Narrow public module exports, real repository/unit-of-work bindings and final reversal coordination; no cyclic module internals or separately committed invoice updates.
- **Verification:** `npm --prefix apps/api run test -- --runInBand --runTestsByPath test/reconciliation-module.int.spec.ts` and `npm --prefix apps/api run build` — import→approve→reverse works through the composed providers and atomic adapter.

## 10a. Early phase prerequisites and integrated gates

These new unchecked tasks fill dependencies exposed by vertical delivery. They follow the same scope/files/verification format as the existing register. They are planning additions, not completed implementation.

### WEB-00 — Resolve the interactive design and UX contract
- [x] **Goal / dependency:** P0, before new interactive screens. Reuse verified foundation UI and the user's selected frontend-design + frontend-design-premium skills.
- **Files:** Evolve `DESIGN.md`; create `UX-CONTRACT.md`; evolve `premium-ui.json`; future `tools/verification/ui-contract.test.mjs`.
- **Deliverable:** Read applicable `.claude` frontend guidance and agent contracts; identify existing canonical tokens/primitives; document table/paging/scroll, forms/errors, confirmations/focus, feedback/loading and async-conflict behavior. Preserve the established visual style. Add only capabilities needed by real phase screens; do not implement components or add unavailable product routes in this planning subtask.
- **Verification:** `node --test tools/verification/ui-contract.test.mjs` — documented canonical owners and evidence paths resolve consistently with the maintained design and runtime tokens; this is contract/configuration validation, not proof that later UI works.

### DEMO-01 — Provide trusted local operator credentials before BFF journeys
- [x] **Goal / dependency:** P0: SETUP-06.1/06.2. Does not depend on domain tables, queue behavior or final application containers.
- **Files:** `tools/demo/provision-operator.ts`, `provision-operator.test.ts`; root package declaration/script for the local TypeScript runner.
- **Deliverable:** Reuse the fixed local JWT identity/capability/issuer/audience/lifetime contract; provision only through the trusted local process, keeping signing material and bearer tokens out of browser bundles, command logs, source control and handoffs. Fail closed outside explicit local-demo mode; no HTTP issuance/login/refresh endpoint. Declare/install the approved local runner before using it; this task is not installation authority now.
- **Verification:** `pnpm exec tsx --test tools/demo/provision-operator.test.ts` — configured issuer/audience and ≤900-second lifetime verify, unsafe mode/configuration is rejected, captured ordinary output contains no credentials. Browser BFF exposure is tested separately in WEB-01.

### DEMO-02 — Seed minimal P1 ledger fixtures through controlled boundaries
- [ ] **Goal / dependency:** P1: reviewed/authorized test migrations and LEDGER-04.3. No simulator HTTP producer, Redis, invoices or packaged application dependency.
- **Files:** `tools/fixtures/seed.ts`, `seed.test.ts`; a fixture-only accepted-event adapter under `tools/fixtures/` if needed; root guarded seed script. Reuse in E2E-02.2 rather than replace it. No dependency on M2's future ingestion repository.
- **Deliverable:** Initialize the two fixed accounts and a stable accepted synthetic event/payment through trusted fixtures and the reviewed ledger unit of work. Preserve exact-money, balance, identity and immutable-history constraints; no trigger disabling/direct corrupt-row insertion. Set related accepted-work outcome consistently through that unit of work, not an independent financial commit. Rerun returns the same identities; refuse non-demo/test targets and never auto-reset data.
- **Verification:** `pnpm exec tsx --test tools/fixtures/seed.test.ts` — actual disposable DB rerun creates one payment with two postings, rejects unsafe targets and leaves the original unchanged. Infrastructure-free unit tests alone do not close this task.

### WEB-03 — Connect the preparation page to actual service readiness
- [x] **Goal / dependency:** P0: SETUP-06.2, WEB-00, DEMO-01, WEB-01/02.
- **Files:** `apps/web/src/app/page.tsx`; `components/service-readiness.tsx`, `service-readiness.test.tsx`; `tests/e2e/readiness.spec.ts` and owned test fixtures.
- **Deliverable:** Existing preparation page displays bounded API/database ready/loading/unavailable states through the health HTTP contract and allowlisted BFF. Preserve DESIGN.md, show no invented financial data or inactive navigation, and never return dependency secrets. Browser test uses real Nest and a guarded real PostgreSQL probe, not MSW alone.
- **Verification:** `pnpm --filter @project/web exec vitest run src/components/service-readiness.test.tsx` and `pnpm exec playwright test tests/e2e/readiness.spec.ts` — ready/unavailable states and safe correlation/problems are visible. Existing backend auth tests still prove protected-route credentials because public health alone cannot.

### PHASE-01-GATE — Prove real ledger inspection and unmatched reversal
- [ ] **Goal / dependency:** P1: DEMO-02, LEDGER-04.3 and LEDGER-05.1–05.3; P0 complete.
- **Files:** `tests/e2e/ledger.spec.ts`; reuse owned-service and guarded fixture support; update execution handoff with actual evidence.
- **Deliverable:** Real browser→BFF→Nest→PostgreSQL journey: inspect signed balances/two postings, supply reversal reason, confirm, see unchanged original plus one exact reversal, recover duplicate submission and safe failed/expired credential behavior. No invoice-aware reversal claim yet. Verify committed database outcome through test-only trusted fixtures, never a public inspection endpoint.
- **Verification:** `pnpm exec playwright test tests/e2e/ledger.spec.ts` — one financial reversal with preserved original, no secret/token leaks, and working keyboard confirmation/focus. Run existing ledger DB/backend checks and frontend typecheck/lint/build before declaring P1 complete.

## 10. M4 — Operator dashboard and BFF

### WEB-01 — Establish the allowlisted server/BFF boundary
- [x] **Goal / dependency:** P0: SETUP-01.3, SETUP-06.2, WEB-00 and DEMO-01; start with the real health contract only. Domain routes are added with their owning phase after its API composition is verified, without waiting for all domains.
- **Files:** `apps/web/src/lib/api/server-api.ts`, `browser-api.ts`, `allowed-routes.ts`; `app/api/v1/[...path]/route.ts`; `src/lib/api/bff.test.ts`.
- **Deliverable:** Server-only Nest URL/operator JWT; browser same-origin client; fixed route+method allowlist initially permitting health and always excluding webhook; add ledger in P1, ingestion in P2, reconciliation in P3. Unimplemented routes remain denied. Host/Origin/content-type checks; filtered headers; preserved success/problems/status/correlation; bounded upstream timeout; no arbitrary URL proxy or DB/Redis dependency.
- **Verification:** `pnpm --filter @project/web exec vitest run src/lib/api/bff.test.ts` — forbidden path/method/origin denied, token never exposed, upstream409/503 preserved.

### WEB-02 — Establish shared workspace/query/form behavior
- [x] **Goal / dependency:** WEB-01, SETUP-03.2.
- **Files:** `apps/web/src/app/layout.tsx`; `lib/query/provider.tsx`, `query-keys.ts`; `lib/forms/problem-errors.ts`; `components/workspace-nav.tsx`; `src/lib/query/workspace.test.tsx`.
- **Deliverable:** Request-isolated server QueryClient, hydration boundary pattern, semantic UI primitives, navigation only to completed routes, URL-backed page/filter state, field/root problem mapping, dynamic/no-store finance pages. Follow WEB-00's canonical interaction/design context. No process-global financial query client or mirrored Zustand data.
- **Verification:** `pnpm --filter @project/web exec vitest run src/lib/query/workspace.test.tsx` — separate requests have isolated cache, error mapping retains input, loading/error/empty shell states render.

### LEDGER-05.1 — Add ledger HTTP hooks and server prefetch
- [ ] **Goal / dependency:** P1: WEB-02, LEDGER-04.3 and DEMO-02. Extend WEB-01's allowlist with the four verified ledger endpoints.
- **Files:** `apps/web/src/features/ledger/api.ts`, `queries.ts`, `server.ts`, `index.ts`, `messages.ts`, `api.test.ts`.
- **Deliverable:** Accounts/journals/detail/reversal calls using contracts; browser through BFF and server prefetch through server adapter; exact query keys and post-reversal invalidation map. No sibling-feature imports.
- **Verification:** `pnpm --filter @project/web exec vitest run src/features/ledger/api.test.ts` — request shape, duplicate response, RFC problem mapping, and invalidation scopes.

### LEDGER-05.2 — Build ledger account and journal inspection
- [ ] **Goal / dependency:** LEDGER-05.1.
- **Files:** `apps/web/src/app/ledger/page.tsx`; `features/ledger/ledger-screen.tsx`, `ledger-screen.test.tsx`, `messages.ts`.
- **Deliverable:** Account signed balances and paginated journal table, URL filters, exact cents formatting, original/reversal indicators, empty/loading/error states. Initial server prefetch hydrates the same query keys.
- **Verification:** `pnpm --filter @project/web exec vitest run src/features/ledger/ledger-screen.test.tsx` — paging/filter rendering, negative liability net debit display, safe long text and failed load.

### LEDGER-05.3 — Build journal detail and confirmed reversal
- [ ] **Goal / dependency:** P1: LEDGER-05.2. Reversal concerns unmatched synthetic payments because invoice persistence is not introduced until P3; do not wait for RECONCILIATION-03.4.
- **Files:** `apps/web/src/app/ledger/[id]/page.tsx`; `features/ledger/journal-detail.tsx`, `reversal-dialog.tsx`, `reversal-dialog.test.tsx`, `messages.ts`.
- **Deliverable:** Two signed postings and immutable history; reason validation and explicit full-reversal confirmation; pending-button protection; conflict/existing-result recovery; original/reversal navigation. P1 accepts nullable affected-invoice result without inventing invoice records. Invoice-aware feedback and cache invalidation are mandatory P3 work in RECONCILIATION-05.4. No optimistic financial success.
- **Verification:** `pnpm --filter @project/web exec vitest run src/features/ledger/reversal-dialog.test.tsx` — blank reason denied, double submit guarded, ambiguous/conflict outcome handled, focus restored after cancel/success.

### INGESTION-05.1 — Add processing read/retry HTTP integration
- [ ] **Goal / dependency:** P2: WEB-02, INGESTION-04.3. Extend WEB-01 with the verified processing read/retry routes; never proxy the simulator webhook.
- **Files:** `apps/web/src/features/ingestion/api.ts`, `queries.ts`, `server.ts`, `index.ts`, `messages.ts`, `api.test.ts`.
- **Deliverable:** Status-filtered list/detail and explicit retry; shared EventOutcome DTO; current processing version stays server-owned; retry invalidates processing records, not a fake completion state.
- **Verification:** `pnpm --filter @project/web exec vitest run src/features/ingestion/api.test.ts` — pending/completed/ignored/failed outcomes and forbidden retry errors preserved.

### INGESTION-05.2 — Build the processing list
- [ ] **Goal / dependency:** INGESTION-05.1.
- **Files:** `apps/web/src/app/ingestion/page.tsx`; `features/ingestion/event-list.tsx`, `event-list.test.tsx`, `messages.ts`.
- **Deliverable:** Paginated status filter, explicit manual refresh, attempt/outcome labels, safe errors and empty state. No realtime/socket dependencies and no PENDING-as-completed-money display.
- **Verification:** `pnpm --filter @project/web exec vitest run src/features/ingestion/event-list.test.tsx` — status/filter/page/manual refresh and disabled/retryable states are correct.

### INGESTION-05.3 — Build event detail and durable retry control
- [ ] **Goal / dependency:** INGESTION-05.2.
- **Files:** `apps/web/src/app/ingestion/[id]/page.tsx`; `features/ingestion/event-detail.tsx`, `retry-dialog.tsx`, `retry-dialog.test.tsx`, `messages.ts`.
- **Deliverable:** Processing timestamps, safe failure code, linked journal when completed, confirmation for eligible manual retry; permanent conflicts explain why retry is unavailable. No raw payload/secret trace display or separate DLQ UI.
- **Verification:** `pnpm --filter @project/web exec vitest run src/features/ingestion/retry-dialog.test.tsx` — forbidden retry, repeated pending result, 503 and successful requeue retain truthful state.

### RECONCILIATION-05.1 — Add invoice/matching HTTP integration
- [ ] **Goal / dependency:** P3: WEB-02, RECONCILIATION-04.3. Extend WEB-01 only with the verified invoice/reconciliation routes after DB reversal coordination is active.
- **Files:** `apps/web/src/features/reconciliation/api.ts`, `queries.ts`, `server.ts`, `index.ts`, `messages.ts`, `api.test.ts`.
- **Deliverable:** Invoice import/list/detail/candidates/history/approval clients; shared schemas; post-approval invalidation of correct invoice/candidate/history/list keys; preserve per-row import results and conflict semantics.
- **Verification:** `pnpm --filter @project/web exec vitest run src/features/reconciliation/api.test.ts` — six endpoint shapes, optional reference, partial import, and precise invalidation.

### RECONCILIATION-05.2 — Build invoice list and import screen
- [ ] **Goal / dependency:** RECONCILIATION-05.1.
- **Files:** `apps/web/src/app/invoices/page.tsx`, `invoices/import/page.tsx`; `features/reconciliation/invoice-list.tsx`, `invoice-import.tsx`, `invoice-import.test.tsx`, `messages.ts`.
- **Deliverable:** Status/pagination, structured JSON batch input with clear example/help, missing reference allowed, ordered row results and retained rejected rows for correction. No PDF/file upload. Do not infer successful batch import from HTTP200 alone.
- **Verification:** `pnpm --filter @project/web exec vitest run src/features/reconciliation/invoice-import.test.tsx` — mixed outcomes, malformed envelope, duplicate/conflict feedback, input preservation and accessible errors.

### RECONCILIATION-05.3 — Build comparison and explicit approval workspace
- [ ] **Goal / dependency:** RECONCILIATION-05.2.
- **Files:** `apps/web/src/app/reconciliation/[invoiceId]/page.tsx`; `features/reconciliation/comparison-workspace.tsx`, `approval-dialog.tsx`, `comparison-workspace.test.tsx`, `messages.ts`.
- **Deliverable:** Structured invoice versus selected payment, explainable reference/date evidence, explicit candidate choice, confirmation, review/history state, link to journal. Missing/different reference is visible but not blocking. Refresh after stale conflict; narrow screens stack panels; preserve keyboard focus.
- **Verification:** `pnpm --filter @project/web exec vitest run src/features/reconciliation/comparison-workspace.test.tsx` — zero/multiple candidates, no auto-approval, reference mismatch permitted, reversed/stale candidate conflict and responsive accessibility states.

### RECONCILIATION-05.4 — Integrate invoice-aware reversal across existing screens
- [ ] **Goal / dependency:** P3: RECONCILIATION-03.4/04.3/05.1–05.3 and P1's existing ledger UI; complete before exposing invoice workflows.
- **Files:** `apps/web/src/features/ledger/reversal-dialog.tsx`, `messages.ts`, `reversal-dialog.test.tsx`; shared `src/lib/query/query-keys.ts` or its established canonical owner; `tests/e2e/ledger.spec.ts` regression extension.
- **Deliverable:** Reversal success displays affected invoice and NEEDS_REVIEW outcome; shared cache invalidation refreshes ledger/accounts and invoice detail/list/candidates/history. Preserve approval history and reference mismatch policy; route composition/shared keys prevent sibling-feature imports. This extends P1 instead of deferring its original unmatched-payment UI until all domains exist.
- **Verification:** `pnpm --filter @project/web exec vitest run src/features/ledger/reversal-dialog.test.tsx` and `pnpm exec playwright test tests/e2e/ledger.spec.ts` — extend the existing ledger browser suite with matched-reversal fixtures and verify real invoice state/history refresh without stale MATCHED display. E2E-01.3 introduces/runs the separate reconciliation browser suite afterward; do not depend on a test file created by a later task. Full P3 gate includes all reconciliation DB/backend checks.

## 11. M5 — E2E evidence and local portfolio package

### E2E-01.1 — Prove signed ingestion and duplicate identity end to end
- [ ] **Goal / dependency:** P2: P1 complete, INGESTION-04.3 and INGESTION-05.1–05.3 complete; disposable environment authorized. Invoice features and final packaging are not prerequisites.
- **Files:** `tools/simulator/sign-event.ts`, `tests/e2e/ingestion.spec.ts`; root Playwright fixture/config updates.
- **Deliverable:** Signed synthetic sender, 50 parallel same-ID requests, different IDs/same settlement, changed-content conflict, byte mutation and expired signature. Verify committed records through a test-only trusted fixture boundary, not a public database-inspection endpoint.
- **Verification:** `pnpm exec playwright test tests/e2e/ingestion.spec.ts` — one accepted identity for the identical flood and one financial entry; invalid signatures have no persistence effects. Do not require a fragile 10ms arrival window or invent uniform completion timing.

### E2E-01.2 — Prove acceptance and worker recovery boundaries
- [ ] **Goal / dependency:** P2: E2E-01.1. This is a P2 exit check, not work postponed until every module/UI is finished.
- **Files:** `tests/e2e/recovery.spec.ts`, `tests/e2e/fixtures/owned-services.ts`; test-only controlled failure hooks.
- **Deliverable:** Interrupt before acceptance commit, after acceptance/before enqueue, before financial commit, and after commit/before queue acknowledgement; isolate Redis outage/restart; stale failure/new completion and manual retry races. Hooks unavailable in non-test mode; never delete shared data.
- **Verification:** `pnpm exec playwright test tests/e2e/recovery.spec.ts` — recoverable accepted outcomes, exact one financial result, due-time/backoff respected, no terminal-state regression.

### E2E-01.3 — Prove import, human approval, and reversal history
- [ ] **Goal / dependency:** P3: P2 complete, RECONCILIATION-04.3 and RECONCILIATION-05.1–05.4 complete. No final packaging dependency.
- **Files:** `tests/e2e/reconciliation.spec.ts`.
- **Deliverable:** Reference-less mixed import, explicit multiple-candidate selection, approval conflict, competing invoices, reversal racing approval, preserved link history, NEEDS_REVIEW, and later manual rematch. Include keyboard-only confirmation and focus recovery.
- **Verification:** `pnpm exec playwright test tests/e2e/reconciliation.spec.ts` — correct cross-module outcomes, no automatic match or revenue entry, no allocation to reversed payment.

### E2E-02.1 — Package API, worker, and web locally
- [ ] **Goal / dependency:** E2E-01.1–01.3; authorization for local packaging only.
- **Files:** `apps/api/Dockerfile`, `apps/web/Dockerfile`, `.dockerignore`, `docker-compose.yml`; `tools/verification/package.test.mjs`.
- **Deliverable:** API and worker share one versioned backend artifact but separate commands; web production artifact; health/startup order; graceful shutdown; private service networking and server-only secrets. PostgreSQL/Redis remain the only infrastructure services; no Python container.
- **Verification:** `docker compose config --quiet` and `node --test tools/verification/package.test.mjs`; when build execution is authorized, `docker compose build api worker web` — images build without embedding secrets.

### E2E-02.2 — Add safe fixtures and local operator provisioning
- [ ] **Goal / dependency:** P4: E2E-02.1, DEMO-01, DEMO-02 and P3 complete. Extend the early trusted tools; do not create a second provisioning or seed implementation.
- **Files:** `tools/fixtures/seed.ts`, `tools/fixtures/seed.test.ts`, `tools/demo/provision-operator.ts`; root `seed`/`demo:provision` scripts and declared local TS runner.
- **Deliverable:** Extend DEMO-02 fixtures into the full accounts/invoices/payments demonstration with stable identities and reuse DEMO-01 provisioning. Seed via trusted initializer/signed event or application use cases, never by bypassing financial invariants. Require explicit demo/test target and refuse other targets. Local JWT provisioning does not print signing secrets or add login/refresh endpoints. Never reset data automatically.
- **Verification:** `pnpm exec tsx --test tools/fixtures/seed.test.ts` — rerun is idempotent, unsafe targets refused, fixture amounts/associations remain correct. `pnpm run seed` is an explicit future demo operation, not a planning-time command.

### E2E-02.3 — Final documentation, checks, and review evidence
- [ ] **Goal / dependency:** E2E-02.2 and all module gates.
- **Files:** `README.md`, `docs/demo.md`, `docs/verification.md`, `docs/execution.md`, `tools/verification/docs.test.mjs`; synthetic demo screenshots captured during authorized local run.
- **Deliverable:** Setup/prerequisites, approval and migration boundaries, ordered demo instructions, seven operator routes, architecture diagram, sample outcomes, limitations, troubleshooting, credential handling and local-only access warning. Capture exact revision/environment/commands/results; independent security/contract/database review at this final gate. Remove stale “production-ready” or unexecuted guarantee claims.
- **Verification:** `node --test tools/verification/docs.test.mjs`; `npm --prefix apps/api run build`; `npm --prefix apps/api run lint`; `npm --prefix apps/api run test -- --runInBand`; `pnpm --filter @project/web run typecheck`; `pnpm --filter @project/web run lint`; `pnpm --filter @project/web run build`; `pnpm --filter @project/web exec vitest run`; `pnpm --filter @project/contracts exec vitest run`; `pnpm exec playwright test` — each must finish successfully with real non-skipped evidence or be reported as incomplete. No public deployment follows automatically.

## 12. API-to-task coverage

| Endpoint | Backend task | UI/client task | Final evidence |
| --- | --- | --- | --- |
| GET `/v1/health` | SETUP-06.2 | WEB-01/03 | WEB-03 in P0; E2E-02.1 regression |
| POST `/v1/webhooks/simulator` | INGESTION-04.2 | Simulator only; not BFF | E2E-01.1/01.2 |
| GET `/v1/ingestion/events` | INGESTION-04.2 | INGESTION-05.1/05.2 | E2E-01.1 |
| GET `/v1/ingestion/events/:id` | INGESTION-04.2 | INGESTION-05.1/05.3 | E2E-01.2 |
| POST `/v1/ingestion/events/:id/retry` | INGESTION-04.2 | INGESTION-05.1/05.3 | E2E-01.2 |
| GET `/v1/ledger/accounts` | LEDGER-04.2 | LEDGER-05.1/05.2 | PHASE-01-GATE; E2E-01.1 regression |
| GET `/v1/ledger/journals` | LEDGER-04.2 | LEDGER-05.1/05.2 | PHASE-01-GATE; E2E-01.1 regression |
| GET `/v1/ledger/journals/:id` | LEDGER-04.2 | LEDGER-05.1/05.3 | PHASE-01-GATE; E2E-01.3 regression |
| POST `/v1/ledger/journals/:id/reversal` | LEDGER-04.2 | LEDGER-05.1/05.3; RECONCILIATION-05.4 | PHASE-01-GATE; invoice-aware E2E-01.3 |
| POST `/v1/invoices/import` | RECONCILIATION-04.2 | RECONCILIATION-05.1/05.2 | E2E-01.3 |
| GET `/v1/invoices` | RECONCILIATION-04.2 | RECONCILIATION-05.1/05.2 | E2E-01.3 |
| GET `/v1/invoices/:id` | RECONCILIATION-04.2 | RECONCILIATION-05.1/05.3 | E2E-01.3 |
| GET `/v1/invoices/:id/candidates` | RECONCILIATION-04.2 | RECONCILIATION-05.1/05.3 | E2E-01.3 |
| POST `/v1/invoices/:id/approval` | RECONCILIATION-04.2 | RECONCILIATION-05.1/05.3 | E2E-01.3 |
| GET `/v1/invoices/:id/history` | RECONCILIATION-04.2 | RECONCILIATION-05.1/05.3 | E2E-01.3 |

## 13. Product-to-task coverage

| Product IDs | Primary implementation | Evidence |
| --- | --- | --- |
| FR-01 | E2E-02.1–02.3 | Fresh local demo and E2E suite |
| FR-02 | SETUP-05.1, INGESTION-03.1/04.2 | HMAC specs, E2E-01.1 |
| FR-03 | LEDGER-03.1, INGESTION-03.3 | Event processing and E2E-01.1 |
| FR-04 | INGESTION-02.1/03.4 | Identity/concurrency specs, E2E-01.1 |
| FR-05 | INGESTION-02.2/03.2/03.3/03.5 | E2E-01.2 |
| FR-06 | SETUP-03.1, LEDGER-01.1/03.1, RECONCILIATION-01.1/03.1 | Contract/unit/direct-engine precision evidence |
| FR-07 | LEDGER-01.2/01.3 | Actual DB rollback tests |
| FR-08 | LEDGER-01.2/01.3, LEDGER-02.1 | Runtime privileges, immutability and append tests |
| FR-09 | LEDGER-03.2, RECONCILIATION-03.4 | Concurrent reversal and E2E-01.3 |
| FR-10 | RECONCILIATION-03.1/04.1/05.2 | Mixed import and E2E-01.3 |
| FR-11 | RECONCILIATION-02.2/03.2/05.3 | Candidate projection/workspace tests |
| FR-12 | RECONCILIATION-03.3/05.3 | Approval concurrency and E2E-01.3 |
| FR-13 | M4 feature -05 tasks | Component states and complete browser journeys |
| FR-14 | RECONCILIATION-01.2/03.4 | Invariant/race tests and E2E-01.3 |

## 14. Tracking, handoff, and next authorized action

P0 is merged and historically verified. P1's schema is approved and INGESTION-01
is VERIFIED, including actual migrations, constraints/privileges and the final
157/157 full API run. Owned original/rerun stacks are stopped and retained.
P1 is not complete and no P1 phase PR/merge is claimed.

**Next action:** LEDGER-03.2 ReversePayment application use case. LEDGER-03.1 is
VERIFIED (307 baseline plus 15 runtime tests). Preserve approved financial/precision
behavior, retained resources and the P1 API/UI/browser delivery order.
Then complete the remaining P1 backend/UI/browser flow in phase order.
