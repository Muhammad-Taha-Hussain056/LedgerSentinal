# LedgerSentinel — Three-Tier Delivery Phases

**Updated:** 2026-12-04.
**Authority:** Planning update requested by the user. No development, migration execution, installation, commit, push, or deployment is authorized by this file.
**Baseline:** [Product](product.md), [architecture](architecture.md), [task register and handoff](execution.md), and the installed-version record in [toolchain](toolchain.md).

## 1. What changes in the delivery plan

The implementation inventory already covers database, backend, and frontend work. Its previous delivery order postponed feature screens until most domain backend work was complete. This revision delivers **one usable flow through all three tiers per phase**.

The architecture's M1–M5 labels remain logical ownership boundaries. P0–P4 below are the execution order, and supersede any older backend-first ordering. M4 frontend work is delivered alongside the domain it consumes. Existing task IDs and verified work remain intact.

**A phase is complete only when its database behavior, backend operations, frontend journey, and integrated evidence are all complete for that phase's bounded scope.** A working backend, a mocked screen, or a generated migration alone does not close a phase.

No schema or business-rule change is required: six tables, single local workspace/operator, USD cents, two-leg balanced entries, one full reversal, structured invoice input, and human match approval remain the baseline.

## 2. Current position

| Phase | Status | Meaning |
| --- | --- | --- |
| P0 — Foundation and trusted browser connection | COMPLETE | Verified and merged to development in PR #1 (399a167); delivery handoff PR #2 (18c5e32). |
| P1 — Inspect and reverse a synthetic payment | IN_PROGRESS | Schema approved; verified inbox checkpoint merged in PR #3 (966ec94). LEDGER-01.1 verified: 209/209 full PostgreSQL-backed API tests. LEDGER-01.2 verified: 228/228 full API tests. LEDGER-02.1 verified:269/269 full API tests and 141/141 contracts. LEDGER-03.1 verified:307 baseline+15 runtime tests. LEDGER-03.2 next. |
| P2 — Receive and recover payment notifications | NOT_STARTED | Signature verification, durable processing and ingestion UI are upcoming. |
| P3 — Import invoices and approve matches | NOT_STARTED | Invoice persistence, approval history and reconciliation UI are upcoming. |
| P4 — Reproducible local portfolio package | NOT_STARTED | Packaging and final whole-system review follow completed vertical flows. |

P0 now has fresh November 30 evidence: 127 backend tests including PostgreSQL,
34 frontend tests, 126 shared-contract tests, 15 provisioning tests, production
builds/type/lint gates and a 3-test real-browser ready/outage/recovery run. See the
[current execution handoff](execution.md) for exact commands, retained resources
and review limits. [P0 PR #1](https://github.com/Muhammad-Taha-Hussain056/LedgerSentinal/pull/1)
is confirmed merged into development (`399a167`). The user resumed P1 on December 1;
its [schema review](p1-schema-review.md) is approved. INGESTION-01 is implemented
and verified against real PostgreSQL after scoped Gate C approval. The final full
API suite passed 157/157 tests; [execution evidence](ingestion-01-migration-review.md)
records the retained owned stacks and timing correction. PR #3 merged that verified
checkpoint. LEDGER-01.1 is now verified after approved migration execution and
a full 209/209 PostgreSQL-backed API run. LEDGER-01.2 is now verified after approved execution and a full 228/228 API
run. LEDGER-01.3 is now verified after approved execution and a full 251/251
API run. LEDGER-02.1 read repositories are now verified with 269/269 full API
tests, 141/141 contracts and compiled API/Next consumers. LEDGER-02.2 is implemented/offline checked; its new execution package
and explicit precision decision were approved; final281+14 runtime verification
passed. LEDGER-03.1 is now verified with 307+15 runtime tests; LEDGER-03.2 is next.

## 3. At-a-glance phase matrix

| Phase | Database delivery | Backend delivery | Frontend delivery | What the operator can actually do |
| --- | --- | --- | --- | --- |
| P0 | Existing pool and real disposable-DB health probe; no domain tables | Finish validation, safe problems, health, and trusted local provisioning | Safe BFF, query/form foundation, existing preparation page with service-readiness state | Open the local app and see truthful API/database readiness; financial features are not claimed |
| P1 | Fixed accounts, immutable journals/postings, exact money, balance/reversal constraints and controlled fixtures | Bounded ledger/account reads, authorized full reversal and safe API contracts | Ledger list, accounts, journal detail and reason/confirmation dialog | Inspect and reverse an unmatched synthetic payment; see both original and reversal |
| P2 | Durable inbox identity, processing version, due-time and outcome consistency | Verify signed simulator events; accept, dispatch, process, recover and retry | Processing list/detail/retry plus links to the existing ledger | Send a signed simulated payment, see it complete once, inspect it, and recover a retryable failure |
| P3 | Invoices, approval links, allocation uniqueness and coordinated reversal | Row import, candidate discovery, explicit approval, history and invoice-aware reversal | Invoice import/list, comparison/approval/history, extended ledger reversal feedback | Import → choose payment → approve → reverse if needed → review invoice with history preserved |
| P4 | Fresh reviewed disposable schema/fixture reproducibility | Final cross-module, recovery, security and contract checks | Cross-flow browser/accessibility regression and documented demonstration | Follow a clean local setup and reproduce the complete synthetic demonstration |

## 4. P0 — Foundation and trusted browser connection

**User outcome:** The operator can open the local app and distinguish readiness from dependency failure. There are no invented balances, inactive feature links, or working-finance claims.

### Database

- Reuse the implemented DatabaseModule and guarded disposable test harness; do not recreate SETUP-04.
- Finish the health API's composition so the real configured database is probed safely.
- No application tables, migration application, truncation, or schema resets belong to this phase.

### Backend

- Complete SETUP-06.2: global boundary validation, RFC-9457 filter, route metadata, and minimal GET `/v1/health`.
- Preserve implemented AuthN-before-AuthZ behavior and the fixed demo operator. Do not add login, registration, refresh, users, or sessions.
- Add DEMO-01: move trusted local credential provisioning forward from the old final-packaging task. It must not depend on app containers, expose signing secrets, write credentials into docs, or run against a public deployment.

### Frontend

- WEB-00 establishes the interactive UI behavior contract before new screens. Preserve current `DESIGN.md`, runtime tokens and foundation.
- WEB-01 implements the same-origin browser BFF and server-only Nest HTTP adapter, initially allowing the health route only. Future endpoints stay denied until their phase adds them.
- WEB-02 supplies the request-isolated query/form/feedback foundation. Do not render links to unimplemented product routes.
- WEB-03 connects the existing preparation page to the real health response, showing ready/loading/unavailable states without exposing database details. This is a foundation readiness surface, not a new dashboard feature.

**Execution order:** Existing completed setup → SETUP-06.2 → WEB-00 → DEMO-01 → WEB-01 → WEB-02 → WEB-03.

**Completion gate:** A real browser reaches Next/BFF/Nest and a real disposable PostgreSQL probe. Unavailable DB produces the agreed safe 503 behavior. BFF route/origin/token-redaction tests and backend auth tests pass. Because health is public from operator auth, this gate does not claim a real protected financial browser action; P1 proves that.

**Required commands:** Existing backend typecheck/lint/build and full tests with the guarded DB; `pnpm --filter @project/web run typecheck`, `lint`, `build`; focused BFF/workspace/readiness component tests; future `pnpm exec playwright test tests/e2e/readiness.spec.ts`. Commands introduced by new tasks become runnable only after implementation.

## 5. P1 — Inspect and reverse a synthetic payment

**User outcome:** The operator can inspect a controlled $100 synthetic payment and reverse it with a reason, seeing the immutable original and the exact offset.

### Database

- Review and authorize the existing schema proposal before generating/applying migrations to the specified disposable environment.
- Run INGESTION-01 first: journal source-event FKs require the inbox relation, even though queue behavior waits for P2.
- Deliver accounts, journals and postings through LEDGER-01.1–01.3. Enforce exact finite USD money, precision rejection, exactly two fixed account legs, completeness, zero sum, one reversal, and mutation/append restrictions.
- DEMO-02 creates minimal controlled fixtures after the reviewed schema exists. It must not require the future webhook producer/queue or bypass financial invariants.

### Backend

- Finish LEDGER-02.1–04.3: repository ports, atomic unit of work, payment mapping, reversal, projections, DTOs, routes and real DI composition.
- API permissions and server-provided actor identity are mandatory. Direct HTTP journal creation remains unavailable; fixture initialization is a trusted local tool.
- Reversal at this point concerns **unmatched payments**. There are no invoice tables or matching records yet. Do not claim invoice-aware reversal complete before P3.

### Frontend

- Extend the BFF allowlist with the four implemented ledger endpoints only.
- Deliver LEDGER-05.1–05.3 in this phase, using the existing WEB foundation: accounts/journals, detail, exact amount display, original/reversal navigation and full-reversal confirmation.
- Handle reason validation, duplicate/ambiguous responses, denied/expired credentials, failed requests, focus return and correct cache invalidation. No optimistic financial completion.

**Execution order:** INGESTION-01 → LEDGER-01.1–04.3 → DEMO-02 → LEDGER-05.1–05.3 → PHASE-01-GATE.

**Completion gate:** Actual PostgreSQL rejection tests prove empty/unbalanced/wrong-account entries, excessive precision, UPDATE/DELETE and later append protections. A real authenticated browser can read and reverse a fixture through BFF/API, and the database contains one exact reversal. Original/history persist; a repeated submission never creates a second reversal.

**Required commands:** Ledger schema/repository/invariant/HTTP/module specs and backend checks from execution.md; focused ledger UI tests; future `pnpm exec playwright test tests/e2e/ledger.spec.ts`. Fixture tools and the E2E harness must reject non-demo/test targets.

## 6. P2 — Receive, inspect, and recover payment notifications

**User outcome:** A signed simulator notification becomes one visible ledger payment. The operator can inspect its progress and explicitly retry an eligible failure.

### Database

- Reuse the P1 inbox schema; do not create a duplicate events table or migrate the same schema again.
- Complete acceptance identity/content checks, due-time queries, processing_version checks, terminal outcome preservation and version-guarded failure accounting.
- Inbox completion and financial posting commit together. Queue loss cannot erase accepted business work.

### Backend

- Deliver INGESTION-02.1–04.3, including raw-byte HMAC, strict freshness window, durable acknowledgement, bounded dispatcher, worker, settlement-identity collision handling, retries and read/retry APIs.
- Introduce the signed simulator driver within E2E-01.1 before running the browser journey. It does not wait for invoice features or final containers.
- Redis/BullMQ is delivery infrastructure; neither a Redis lock nor a queue acknowledgement proves money was posted.

### Frontend

- Extend the BFF for processing list/detail/retry; keep the webhook server-to-server and outside its allowlist.
- Complete INGESTION-05.1–05.3 alongside the backend. Use manual refresh, clear PENDING/COMPLETED/IGNORED/FAILED labels, explicit retry and journal navigation.
- Permanent content conflicts are not presented as retryable. No raw signatures, payload secrets, fake worker-live state, sockets or separate DLQ product.

**Execution order:** INGESTION-02.1–04.3 → INGESTION-05.1–05.3 → E2E-01.1 → E2E-01.2.

**Completion gate:** A real signed event becomes visible through ingestion and ledger screens. Fifty duplicates and distinct delivery IDs for one settlement still produce one financial result. Verify invalid signatures, changed financial content, retry exhaustion, Redis unavailability, accepted-but-not-enqueued recovery, post-commit redelivery and stale-worker failure updates.

**Required commands:** Ingestion unit/real-DB/HTTP/module tests and backend checks; processing UI component tests; `pnpm exec playwright test tests/e2e/ingestion.spec.ts` and `pnpm exec playwright test tests/e2e/recovery.spec.ts`. Fault scenarios control only owned disposable services. P4 reruns these suites; it is not their first execution.

## 7. P3 — Import invoices, approve matches, and review reversals

**User outcome:** The operator imports structured invoices, compares eligible payments, explicitly approves a match, and sees an invoice return to review if its payment is reversed.

### Database

- Deliver RECONCILIATION-01.1/01.2: invoices, append-only approval links, indexed RESTRICT relationships, current allocation uniqueness and cross-record checks.
- Current allocation must have approval history, equal amount/currency, and an unreversed PAYMENT. Integrity checks cover invoice changes, link insertion and reversal insertion.
- Install and verify atomic invoice-aware reversal coordination before any matching workflow becomes available. An old ledger reversal cannot leave a MATCHED invoice pointing at a reversed payment.

### Backend

- Deliver RECONCILIATION-02.1–04.3, including independent row import outcomes, optional references, deterministic candidates, human approval and preserved history.
- Reuse the original-payment-before-invoice lock order in approval and reversal. Include one-invoice/two-payments, two-invoices/one-payment, and approval/reversal races.
- Matching creates no journal or revenue recognition. No fuzzy percentages, auto-approval, partial allocation, write-off, or invoice issuance.

### Frontend

- Deliver RECONCILIATION-05.1–05.3 with import/list/comparison/history/approval. Make optional or different references visible without blocking eligible approval.
- Deliver RECONCILIATION-05.4: extend the existing ledger reversal UI with affected-invoice review feedback and refresh invoice detail/list/candidates/history plus related ledger/account queries.
- Keep cross-feature query factories in `src/lib`; compose feature views through routes. Never import reconciliation internals into the ledger feature.
- Extend BFF allowlisting only after these APIs are composed and verified. Do not expose the invoice workflow while schema, API and reversal integration disagree.

**Execution order:** RECONCILIATION-01.1–04.3 → RECONCILIATION-05.1–05.4 → E2E-01.3.

**Completion gate:** A real browser imports a mixed-validity batch, selects and approves a payment, inspects history, reverses the linked payment, and observes NEEDS_REVIEW with cleared current match and preserved approval. Then it can manually select another eligible payment. Missing reference, stale candidates, race conflicts and narrow/keyboard layouts have evidence.

**Required commands:** Reconciliation schema/invariant/repository/import/approval/race/HTTP/module specs, backend checks, invoice/comparison and extended ledger UI tests; `pnpm exec playwright test tests/e2e/reconciliation.spec.ts` plus rerun `tests/e2e/ledger.spec.ts` after extending reversal.

## 8. P4 — Package and verify the local portfolio demonstration

**User outcome:** A reviewer can create an explicitly authorized disposable local environment and reproduce the complete synthetic demonstration.

### Database

- Prove the reviewed migrations and idempotent full-demo fixtures against a fresh explicitly selected disposable database. Do not reset existing developer data.
- Recheck runtime-role restrictions and historical integrity. Distinct credential names alone are not privilege evidence.

### Backend

- Package API and worker from the same backend artifact with separate entry points, PostgreSQL and Redis private networking, readiness and graceful shutdown.
- Run all backend/domain/recovery tests; review security, API contracts, migrations and financial invariants at the integration milestone.

### Frontend

- Package the web production artifact; prove runtime workspace contract imports and server-only credential handling.
- Rerun all real browser journeys against packaged services. Review accessible confirmations, forms, tables, feedback, narrow-screen layout and cross-feature invalidation.

**Execution order:** E2E-02.1 → E2E-02.2 → E2E-02.3. These reuse early DEMO provisioning/fixture code rather than create a second tool.

**Completion gate:** Fresh-local setup, full-demo seed rerun, all DB/backend/frontend/browser checks, screenshots and exact command/revision/environment evidence. README limitations stay explicit. Public hosting remains outside scope and requires its own access/deployment design.

## 9. Mandatory per-phase working method

1. **Read the handoff and scope.** Inspect current Git status and preserve existing changes. Select the next task from the phase, not from physical heading order in execution.md.
2. **Load applicable guidance explicitly.** Read root CLAUDE.md, relevant `.claude/rules`, routed skills, installed agent contracts and relevant available specifications. Nothing is assumed to activate automatically in Codex. Do not load the entire toolkit indiscriminately.
3. **Plan the three-tier contract.** Name the user action, DB constraints/transaction, backend request/response/auth/problem behavior, UI states and verification. Resolve consequential gaps before implementing dependent behavior.
4. **Use the applicable roles within their contracts.** Architect plans; repository builder owns DB infrastructure; service/API builders own their respective logic/transport; frontend architect/builders own frontend placement and interactions; fullstack-agent integrates approved transport only. Shared contract/migration edits have a single owner.
5. **Implement and prove small tasks.** Confirm relevant failing behavioral tests, implement the bounded slice, run its checks, then integrate through a real phase API and database. Mock/component evidence complements rather than replaces the integrated journey.
6. **Close the phase only after all four checks pass:** database; backend; frontend; real browser-to-database flow. Include negative, duplicate/stale/concurrent and recovery behavior applicable to that phase.
7. **Update the durable handoff.** Record task and phase status, actual verification date/results, remaining review/integration work and exact next step. No commit/push without explicit user instruction. No migrations beyond their authorized reviewed test target.

### 9.1 Skills and agent routing

| Work | Read applicable skills/rules | Existing agent contracts |
| --- | --- | --- |
| Phase/interface architecture | `.claude/skills/fullstack/system-architecture`, root CLAUDE.md and relevant architecture references | backend-architect; frontend-architect; database-architect for schema |
| Schema/constraints/migrations | database-engineering; schema-design-pragmatics; drizzle-schema-patterns; repository-pattern; database rules | database-architect → database-verifier at schema gate; repository-builder after approval |
| Backend logic/HTTP | nestjs-engineering routing references; backend-patterns index and selected patterns; backend/security/code-style rules | service-builder; api-builder; backend-verifier; contract-reviewer |
| Frontend structure/data | nextjs-engineering; arch-feature-boundaries/code-placement; next-server-vs-client; query/BFF/mutations/forms/error/a11y skills relevant to task | frontend-architect; feature-builder; ui-builder; frontend-verifier; standards-reviewer; a11y-reviewer |
| Integrated transport | Approved shared contract, BFF/query/mutation guidance | fullstack-agent, limited to transport; no independent business-rule changes |
| Cross-phase gates | Domain evidence and scoped security/contract/performance checks | security-reviewer, contract-reviewer, database-verifier, test-writer as warranted |

These names refer to existing `.claude/agents/...` files; they do not claim automatic agent activation. Runtime assignments name exact writable paths/exclusions, inputs, applicable guidance, required checks and stop conditions. Read-only architects/reviewers never modify code. Use the task's implementation mode; do not spawn every listed role for every micro-task.

### 9.2 Frontend design agreement

On 2026-11-30 the user selected the installed **frontend-design + frontend-design-premium** skills. The initially mentioned `ui-ux-promx` skill was not found and is not an outstanding dependency or an instruction to install anything.

- Read upstream frontend-design first, then premium and the relevant canonical UI/consistency/data-entry/async/accessibility references.
- Preserve root DESIGN.md and `packages/ui/src/tokens.css`; evolve them together when a reviewed interaction needs a new semantic token or shared primitive.
- Before interactive screens, document canonical ownership in `UX-CONTRACT.md` and update `premium-ui.json` with the capabilities actually used and real verification evidence. Keep DESIGN.md's visual ownership; do not replace it wholesale with a new theme.
- Define table pagination/filtering, buttons, form errors, dialogs, notifications, loading/busy behavior, keyboard focus, scroll ownership, missing-data and recovery states once. Reuse those decisions through shared primitives; avoid independent screen-specific variants.
- English product/admin context, synthetic USD records, no inferred market/localization expansion. No design decoration may obscure exact amounts, irreversible-looking consequences, state or errors.
- Validate real screens visually and with keyboard/narrow-screen checks. Tests, screenshots or design assertions from a static foundation do not prove later interactive workflows.

Generic cookie/refresh examples in toolkit skills do not override the maintained server-held local JWT design. Missing `.claude/CLAUDE.md` references resolve to the existing root file; unavailable `docs/specifications/` links remain documented gaps, never fabricated rules or hidden approvals.

## 10. Phase completion record

For each phase record: phase ID; included task IDs; DB evidence; backend evidence; frontend evidence; real integrated journey result; review findings resolved/deferred; date/environment/revision; code integration state; and next authorized task. Leave a phase IN_PROGRESS if any required tier or journey lacks evidence.

**Immediate next step:** Present SETUP-06.2's bounded scope, files and checks, then implement only when authorized. This documentation change does not start it or repeat previously verified setup.
