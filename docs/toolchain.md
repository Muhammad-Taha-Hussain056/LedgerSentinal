# Toolchain and workspace

SETUP-01.1 establishes tooling only. The user authorized this task on 2026-11-11.
Application harnesses were subsequently authorized in SETUP-01.2/01.3; their evidence
is recorded in `docs/execution.md`. Financial services, schemas and runtime integration
still belong to later tasks.

## Version matrix

| Tool | Exact baseline | Compatibility and evidence |
| --- | --- | --- |
| Node.js | 24.10.0 | Installed runtime observed with `node --version`. Supported project range: `>=24.10.0 <25`, preserving the execution plan. |
| pnpm | 10.24.0 | Installed version observed with `pnpm --version`; registry metadata requires Node >=18.12. Pinned by `packageManager` and `engines.pnpm`. |
| Turborepo | 2.11.10 | Exact published 2.x release confirmed through the npm registry; installed CLI validates the real task graph in the workspace test. |
| TypeScript | 5.9.3 | Registry metadata requires Node >=14.17; the verification compiles safe and unsafe fixtures with the installed compiler. |
| YAML parser (verification only) | 2.9.1 | Registry metadata requires Node >=14.6; parses the actual workspace and generated lockfile. |

These are the compatible versions for this task, not a claim to pin the entire
application stack. NestJS/Jest belong to SETUP-01.2, Next.js/React/frontend test tools
to SETUP-01.3, and contract dependencies to SETUP-03.1. Check exact versions and peer
requirements before those tasks install them. PostgreSQL/Redis image pinning belongs
to SETUP-02; this task does not approve or start a disposable service environment.

Registry checks used `npm view turbo@2 version engines --json`,
`npm view typescript@5.9.3 version engines --json`,
`npm view pnpm@10.24.0 version engines --json`, and
`npm view yaml@2 version engines --json`.

## Package ownership and dependency direction

| Reserved location | Package name | Manifest owner |
| --- | --- | --- |
| `apps/api` | `@project/api` | SETUP-01.2 |
| `apps/web` | `@project/web` | SETUP-01.3 |
| `packages/ui` | `@project/ui` | SETUP-01.3 |
| `packages/contracts` | `@project/contracts` | SETUP-03.1 |

`apps/*` and `packages/*` admit direct members only. No placeholder manifests are
needed for this task. Actual workspace links are checked in SETUP-03.2 once the
consumed packages exist. `@project` comes from `.claude/orchestra.config.json`.

- Applications may depend on public exports from `@project/ui` and `@project/contracts`.
- Packages never depend on applications. Applications never depend on each other.
- UI stays domain agnostic: no contracts, feature, or application imports.
- Contracts contain transport schemas/types and Zod only; no React, Next.js,
  database, or Node-only runtime dependencies.
- No relative imports across package boundaries or dependency cycles. Declare
  `workspace:*` dependencies only after the target manifests exist.
- Keep the root private and tooling-only. Do not add packages without a task that owns them.

The approved task uses the plan's package-manager resolution: root `pnpm install`
owns installation and the single `pnpm-lock.yaml`; frontend orchestration uses pnpm.
Backend scripts use `npm --prefix apps/api run <script>` after SETUP-01.2. Do not run
backend `npm install` or generate a competing npm lockfile. This task-specific
resolution takes precedence over the toolkit's generic backend installation wording.
The toolkit's separate-repository contracts publishing example does not apply here:
this plan uses one workspace, with consumption finalized in SETUP-03.2.

## Task graph and TypeScript

Build waits for dependency builds and caches `dist` and `.next` output excluding
Next's cache. Typecheck waits for dependency typechecks; tests wait for dependency
builds and may cache coverage. Lint is independent. Dev is persistent and uncached.
The shared TypeScript file participates in task hashes. Future packages expose
`build`, `typecheck`, `lint`, `test`, and `dev` as appropriate to their owned harness.

The shared compiler baseline enables strict checking, checked indexed access,
exact optional properties, isolated modules, and consistent filename casing.
ES2022 supports exact bigint arithmetic. Each consumer owns its input/output, JSX,
module, and runtime types; the API harness must override the frontend-oriented
module settings for its selected Nest runtime. No global path aliases bypass exports.

An empty Turbo dry run at this stage validates configuration only. It is not an
application build, lint, or test pass. Run the named workspace verification instead:

```powershell
pnpm install
node --test tools/verification/workspace.test.mjs
```

Verification checks installed Node/pnpm, parsed member globs, lockfile pins, task
ordering, the real Turbo dry run, and compiler behavior. It does not require future
package manifests. Git actions and subsequent tasks require session authorization.

## API and web harness matrix (2026-11-12)

| Area | Verified exact versions |
| --- | --- |
| Nest module/testing runtime | Nest common/core/testing 11.2.9, reflect-metadata 0.2.2, RxJS 7.8.2 |
| API test/compiler tools | Jest 29.7.0, ts-jest 29.4.5, TypeScript 5.9.3, Node types 24.10.0 |
| API/UI lint | ESLint and @eslint/js 9.39.1, typescript-eslint 8.48.0 |
| Web runtime | Next and eslint-config-next 16.4.6, React/React DOM 19.3.1; React types 19.3.0 |
| Component/network tests | Vitest 4.1.12, Vite 7.3.8, React plugin 5.2.0, jsdom 27.4.0, MSW 2.12.3 |
| Rendering assertions | Testing Library React 16.3.3, DOM 10.4.1, jest-dom 7.0.1 |
| Browser harness | Playwright 1.65.0; this machine's installed Chrome via PLAYWRIGHT_CHANNEL=chrome |

Exact pins and resolved transitive dependencies live in the package manifests and
the single generated pnpm lockfile. Official npm engine/peer metadata was checked,
then the actual compiler, lint, component tests, production build and browser tests
were run. This does not certify compatibility with every platform or future module.

The latest jsdom and MSW dependency chain require newer Node patches than 24.10.0;
the selected versions preserve this task's existing runtime without disabling engine
checks. React is centrally pinned in the workspace catalog; UI declares React as a
peer rather than installing an independent runtime. No contracts manifest is fabricated.

## Cache and temporary storage

The project is on D, but tool defaults originally used the Windows user profile on C.
After that drive ran out of space, `.npmrc` set repository-local `.pnpm-store`,
`.pnpm-cache`, `.pnpm-state`, and `.npm-cache` paths. These are ignored by Git.
Verification processes also scoped TEMP/TMP to `.superpowers/tmp` and npm_config_cache
to the repository's `.npm-cache`. Installed Node/npm binaries may still reside on C;
no unrelated files or existing shared caches were moved or removed.

On Windows, use `npm.cmd` for the documented API commands if the PowerShell npm shim
strips the `--` separator. The API compiler-watch command does not start an HTTP server.
Frontend typecheck runs `next typegen` first; it works without a preceding build.
Browser smoke tests require a web production build and start/stop their own server
on 127.0.0.1:3100; no API is started before its actual bootstrap exists.

UI review evidence includes the strict premium audit (0 findings) and the pinned
official DESIGN.md linter (exit 0, no errors). The latter reports two orphan-token
warnings for muted/border because those roles are consumed directly in CSS rather
than its limited component-token schema. Runtime mappings and screenshots were
checked; no duplicate or unused runtime colors were introduced to silence the tool.

## Disposable local services (SETUP-02)

`docker-compose.yml` defines configuration only, for a single owned
`ledgersentinel-test` stack. No service startup or migration has been performed.

| Service | Exact official image and immutable manifest index | Host-only endpoint |
| --- | --- | --- |
| PostgreSQL | `postgres:16.15-alpine3.24@sha256:aa6cb33cf4c19c765cefcf48d96176258800870a9a1e930ad126200f9d825139` | `127.0.0.1:55432` |
| Redis | `redis:7.2.17-alpine3.22@sha256:ea0b4a0bac3988a3129908075d6219d78cc7b2a0a4b643b14ce857333026177a` | `127.0.0.1:56379` |

Checked on 2026-11-12 against official Docker Hub tags and registry manifests;
both indexes include linux/amd64 and linux/arm64. Docker Compose v2.32.4 was used
for real configuration validation. Registry inspection did not pull image layers.

The fixed database is `ledgersentinel_test`, initialized by `ledger_test`. That
account is an initialization superuser, not the future restricted application
runtime role. PostgreSQL data and Redis append-only data have separate project-owned
`*_test_data` volumes. There are no bind mounts, external volumes, app containers,
host-network services, restart policies that start services automatically, or
published non-loopback ports.

`.env.example` contains names with empty values only: POSTGRES_PASSWORD,
TEST_DATABASE_URL and TEST_REDIS_URL. The latter two are reserved for later harnesses.
Compose refuses an unset/empty password. Real values stay human-managed; no usable
credential is committed. Health checks probe process availability with bounded
intervals/timeouts/retries; they do not prove authenticated SQL or financial invariants.

The tests require the Compose CLI but not its daemon, running services, credentials,
or network access:

```powershell
node --test tools/verification/compose.test.mjs
```

They select `.env.example` explicitly and inject an in-process nonsecret marker for
configuration expansion. The equivalent standalone validation used during this task
sets POSTGRES_PASSWORD to that marker and COMPOSE_ENV_FILES to `.env.example`, then
runs `docker compose config --quiet`. Never use this marker to start services.

Future startup needs explicit environment authorization and a real disposable test
password. One stack owns the fixed project/volume names; parallel runs require
distinct owned project namespaces. Do not target a demo/production database, reuse
another developer's volumes, or reset/delete data automatically. The next database
harness and all migrations remain separately gated.

## Common contracts (SETUP-03.1)

`@project/contracts` uses Zod 4.6.7 as its only runtime dependency and tsup 8.5.0
for bundled ESM/CJS plus matching `.d.ts`/`.d.cts` outputs. TypeScript 5.9.3,
Vitest 4.1.12 and the established ESLint tools verify the package. Registry metadata
was checked: tsup 8.5.0 supports Node >=18; tsup 9 requires a newer patch than this
machine's Node 24.10.0, so the compatible 8.x release was selected.

Required common tests, package typecheck/build/lint, `.mts`/`.cts` declaration
consumers, and both real Node export conditions were executed successfully. Export
tests enforce the public root boundary. No application dependencies or root path
aliases bypass package exports. API/Next production consumption belongs to SETUP-03.2.
See [the package contract](../packages/contracts/README.md) for serialization rulings.

## Domain contracts and application consumption (SETUP-03.2)

API and web now declare real `workspace:*` dependencies on `@project/contracts`.
Build the compiled contracts package before direct application builds; root Turbo
also follows the declared dependency graph. No new library versions were introduced.

The API build uses a separate NodeNext `.cts` fixture to compile and execute the
CommonJS export by package name; its generated `.contract-build` directory is
ignored and is not production source. The web build runs the actual operator app
build and a separate Next fixture that parses a real synthetic domain payload
during prerender. A generated-HTML assertion confirms execution. Fixture sources
are excluded from the operator app's TypeScript project and routes; the compiled
package is not bypassed through TypeScript aliases or `transpilePackages`.

Executed evidence: 53 domain tests, 126 total contracts tests, 3 compiled-export
tests, contracts typecheck/build/lint, both required application builds including
consumer gates, API/web regression/typecheck/lint, and the workspace gate. No
HTTP behavior, financial operation, database connection or infrastructure startup
is implied by this transport/build verification.

## Database plumbing (SETUP-04)

The provider uses `@nestjs/config` 4.0.2 (CommonJS, compatible with Nest 11),
`pg` / `@types/pg` 8.23.1, `drizzle-orm` 0.45.4, and `drizzle-kit` 0.31.11.
The API uses Node16 module resolution to consume the contracts package exports;
its package remains CommonJS. Strict `tsc` verification accompanies isolated
ts-jest compilation. The standalone DatabaseModule is not yet wired into the empty
AppModule; the later health/gateway task owns application composition.

Runtime `DATABASE_URL` is supplied through ConfigService, without implicit `.env`
loading. Pool defaults are five connections, 3-second connection timeout,
10-second idle timeout, 5-second statement timeout, and 6-second query timeout.
Optional pool/connection/idle overrides must be positive bounded integer strings;
leave them unset to use defaults. Errors never include connection strings or raw
driver messages. Module destruction awaits pool shutdown exactly once.

`npm.cmd --prefix apps/api run test:unit` needs no PostgreSQL. The required real
connection verification is:

```powershell
npm.cmd --prefix apps/api run test -- --runInBand --runTestsByPath test/database-health.int.spec.ts
```

Supply `TEST_DATABASE_URL` only in the local process. Missing configuration fails
the integration suite rather than skipping it. The harness accepts only PostgreSQL
with credentials, loopback host, port 55432, and exact database `ledgersentinel_test`;
it rejects query overrides, fragments and encoded database-path substitutions
before constructing a pool. It overrides runtime configuration explicitly and does
not reset, migrate, truncate or provision data. The full API `test` suite includes
this integration test; use `test:unit` for infrastructure-free checks.

`db:generate` is offline and points to future approved schema files. None exist in
SETUP-04. `db:migrate` uses a separate config requiring `MIGRATION_DATABASE_URL`,
the same disposable target, a different decoded username from `DATABASE_URL`, and
`ALLOW_TEST_DATABASE_MIGRATIONS=reviewed`. The marker records operator intent; it
does not replace Gate C's SQL/privilege review. No runtime-credential fallback is
allowed. Different usernames do not prove database grants: restricted runtime
privileges and actual schema migrations remain later approved work. Neither
generation nor migration is part of this task's connection verification.

## HTTP request boundary and interceptors (SETUP-05)

`@nestjs/platform-express` is pinned to 11.2.9, matching Nest core/common/testing.
The workspace lockfile records its Express 5.2.1 adapter dependency graph. No
separate body parser dependency or second parsing pass is installed by application
code. Bootstrap creates a native `rawBody: true` application, registers correlation
before parsing, then configures native JSON and URL-encoded parsers with the same
256 KiB byte limit. Native parser registration recognizes these configured parsers
and does not add defaults. Compressed content is refused (`inflate: false`) so
decompression cannot replace the bytes later used for signature verification.
Malformed/oversized/unsupported-encoding parser errors use safe generic messages.

`npm.cmd --prefix apps/api run start` runs the compiled `dist/main.js`, on loopback
only with default port 3001. An optional process-only `PORT` must be an integer
string from 1 to 65535. ConfigService reads process configuration without implicit
dotenv loading. Shutdown hooks are enabled. Importing `main.ts` does not listen.
No domain endpoints or readiness endpoint are added by SETUP-05.

GatewayModule exports the correlation middleware and binds LoggingInterceptor and
ResponseInterceptor globally via APP_INTERCEPTOR. Controllers may return plain
data, an existing shared transport envelope, or `PaginatedResult(data, pagination)`.
Pagination is validated using shared contracts, current correlation IDs replace
stale envelope IDs, and no-content responses and problems bypass success wrapping.
Errors thrown downstream stay errors; the global RFC-9457 exception filter and
validation are deferred to SETUP-06.2. The logging interceptor uses static
controller/handler names rather than user-controlled paths, and records only safe
method, correlation, status, outcome, and elapsed-time fields. It observes handler
execution; parser and guard failures occur before interceptors and are not claimed
as interceptor log coverage.

References: [Nest native raw-body and size limits](https://docs.nestjs.com/faq/raw-body),
[Nest interceptors and global DI registration](https://docs.nestjs.com/interceptors).

## Local operator authentication (SETUP-06.1)

The API pins `@nestjs/jwt` 11.0.2, whose CommonJS build and Nest 11 peer range fit
the existing Node16/CommonJS compilation and Jest harness. Its resolved JWT
implementation is `jsonwebtoken` 9.0.3. The ESM-only JWT 12 release was inspected
but is not retained in the manifest or lockfile.

ConfigService requires explicit `LOCAL_DEMO_MODE=true`; there is no default demo
mode or credential. `OPERATOR_JWT_SECRET` must be the canonical unpadded base64url
encoding of 32-64 cryptographically random bytes, decoded to the HMAC key before
verification. `OPERATOR_JWT_ISSUER` and `OPERATOR_JWT_AUDIENCE` must be nonempty
printable ASCII strings, each at most 128 characters with no whitespace. Supply
these through the process environment; configuration does not read `.env` files.
Missing or invalid auth configuration prevents application startup with a generic
configuration error that does not include values. Never put these credentials
in NEXT_PUBLIC variables, fixtures, source control or handoff files.

AuthNGuard precedes AuthZGuard globally. It clears any existing request actor,
requires exactly one Authorization header, bounds its length to 8192 characters,
and verifies the bearer token with an HS256-only algorithm allowlist, exact
configured issuer/audience and `demo-operator` subject. Integer iat/exp are required;
future iat, expired tokens, future nbf and lifetimes over 900 seconds are denied
without clock tolerance. Only known, unique capabilities within the fixed server
allowlist are accepted. The resulting actor and capability array are frozen;
client body/header identity claims cannot supply or extend them. Verification
failures return generic 401 responses; JWT details are never included.

`@Public()` explicitly bypasses operator auth only. `@AuthN()` can override a public
controller at handler scope. `@AuthZ(...)` declares server-owned capability metadata,
and `@CurrentUser()` reads the actor verified by AuthN. Webhook HMAC verification
remains a separate guard, and global RFC-9457 response filtering is SETUP-06.2.
No login/refresh endpoint, persistent user/session model or browser token storage
is added by this task. Local operator provisioning is a later trusted-tool task.

HTTP tests use the real verifier and random process-only credentials, not a mocked
authentication guard. Prior parser/interceptor test controllers opt into public
metadata explicitly. Dedicated AuthZ unit tests remain in operator-authz.spec.ts.

References: [Nest JWT module](https://github.com/nestjs/jwt),
[JWT verification options](https://github.com/auth0/node-jsonwebtoken).

References: [node-postgres pooling](https://node-postgres.com/apis/pool),
[Nest configuration](https://docs.nestjs.com/techniques/configuration),
[Drizzle PostgreSQL](https://orm.drizzle.team/docs/get-started-postgresql).

References: [Turborepo configuration](https://turborepo.com/docs/reference/configuration),
[pnpm package metadata](https://pnpm.io/package_json),
[TypeScript strict checking](https://www.typescriptlang.org/tsconfig/strict.html).

## P0 validation and browser connection (2026-11-30)

The current P0 task uses the existing Node 24.10.0 / pnpm 10.24.0 runtime.
Exact additions checked against registry metadata before installation:

| Package | Version | Purpose |
| --- | --- | --- |
| class-validator | 0.15.1 | Strict request DTO validation |
| class-transformer | 0.5.1 | Explicit nested DTO transformation |
| @nestjs/swagger | 11.4.8 | Actual route/response OpenAPI metadata, Nest 11 compatible |
| @tanstack/react-query | 5.108.4 | React 19 compatible request cache and hydration |
| react-hook-form | 7.92.0 | Typed field/root problem adapter and retention proof |
| server-only | 0.0.1 | Build-enforced server configuration/adapter boundary |
| tsx | 4.23.15 | Node >=18 local trusted tooling runner |

Workspace pnpm owns the only lockfile. Backend checks still use npm scripts.
Swagger types must use its public package export; its 11.4.8 exports map rejects
older deep-import examples. Strict validation disables implicit conversion to
preserve exact string boundaries. Future invoice-import DTOs validate only the
bounded records envelope, leaving each unknown row to independent validation.

Next 16.4.6 normalizes loopback NextRequest URLs to localhost. The BFF therefore
checks the configured Host and explicit browser Origin/fetch-site, rather than
comparing the normalized internal URL's origin. This behavior has a real
NextRequest regression test; it does not relax the route/destination allowlist.

`node tools/verification/p0-services.mjs backend` provisions one unique owned
PostgreSQL Compose project, runs the full backend suite, and stops its container.
The browser mode starts the compiled API and delegates through DEMO-01 to
Playwright/Next. Signing material is removed from the Next child environment.
All secrets are process-only; no migration, reset, data deletion or Redis startup
occurs. Owned volumes and containers remain stopped for inspection. A cold API
start needs a bounded 40-second readiness window on this machine.

Design lint uses the one-off pinned `@google/design.md@0.3.0` CLI; no dependency
was added for that tool. Its two existing muted/border orphan-token warnings
remain parser limitations: both roles are consumed directly in runtime CSS.
The premium auditor recognizes seven built-in capability names only. Its manifest
checks Scrollbar; the project-owned ui-contract test separately verifies all
additional documented canonical owners and evidence, including readiness,
Button, form errors and query cache. Neither static check substitutes for browser
interaction proof.

## INGESTION-01 offline implementation (2026-12-02 handoff)

No dependency changes. Drizzle ORM 0.45.4/Kit 0.31.11 generate the inbox table,
checks, three indexes and ordered custom immutability migration metadata offline.
Versions use bigint and database instants use string mode; the existing pg adapter
returns timestamp text to Drizzle, avoiding Date's millisecond truncation. These
are mapping checks, not PostgreSQL execution proof. Zod 4's options array needs an
explicit nonempty narrowing before passing it to pgEnum; contract values are not
duplicated in a local enum.

The separate migration guard and Gate C remain active. The concrete packet is
[ingestion-01-migration-review.md](ingestion-01-migration-review.md); it fingerprints
22 direct inputs and refuses changed files, missing acknowledgement/authorization,
existing owned namespace reuse, non-test targets and shared cleanup. At the offline
checkpoint only refusal/guard tests had run; approved runtime evidence follows.
The P0 service runner does not install this new schema and cannot establish the
new inbox gate. After execution approval, use the reviewed inbox runner for the
full API suite with the installed schema and distinct runtime/migrator roles.

INGESTION-01 runtime follow-up: execution approval was received and the reviewed
SQL/roles were applied. All 26 inbox database cases passed initially; the full
suite had one existing health HTTP 5-second deadline failure. That integration
file now has a bounded 15-second Jest budget for Nest startup, the existing
6-second dependency probe and shutdown; assertions/application behavior are
unchanged. The updated 23-input package reused identical SQL in fresh project
ledgersentinel-p1-inbox-20261202-rerun and passed all 157 tests across 12 suites.
Both original and rerun services are stopped and data retained. No dependency
changes, reset, later ledger migration or full P1 completion occurred.

### LEDGER-01.1 offline follow-up - 2026-12-02

Verified inbox checkpoint merged to development through PR #3 (`966ec94`), then
branch `phase/p1-ledger-accounts-journals` was created. No dependency/toolchain
changes. New account/journal Drizzle schemas generated migration 0002 offline;
repeat generation found no changes. Typecheck, lint and API build passed after
correcting test-only enum/assertion formatting issues. Unit suite: 10/10 suites,
130/130 tests. Historical/new runner guard tests: 6/6; no database access.
Independent SQL/runner verifier passed static review. The separate 29-input
[execution package](ledger-01.1-migration-review.md) has not been applied;
PostgreSQL tests and Gate C execution approval remain pending. No runtime
financial writes, production migration, reset or deletion occurred.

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

LEDGER-02.2 execution2026-12-04: exact package and precision mapping approved.
Final same-SQL run passed281/281 baseline plus14/14 runtime UOW tests,22 suites,
zero skips,exit0. Original host-interrupted health timeout and subsequent setup
failure are not passes; all stopped targets retained. Runner-only correction adds
safe stage/code diagnostics and bounded read-only readiness,6 guard tests pass.
No application/assertion/SQL/grant changes for these reruns; all 13SQL digests equal.
No new dependencies, reset, deletion or production changes. Details in migration
review and current handoff. Next LEDGER-03.1; P1 remains incomplete.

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
