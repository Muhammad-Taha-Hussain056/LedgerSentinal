# LedgerSentinal

LedgerSentinel is a local portfolio project demonstrating reliable payment ingestion, an immutable ledger, and human-reviewed invoice reconciliation with synthetic data.

## Project documents

- [Product scope](docs/product.md)
- [Architecture](docs/architecture.md)
- [Execution plan](docs/execution.md)
- [Engineering instructions](CLAUDE.md)

Workspace, API compilation/testing, and frontend foundation harnesses are implemented.
PostgreSQL/Redis test-service configuration is defined and validated. Financial
features remain pending their owning tasks. SETUP-04 adds the database provider and
read-only disposable database harness; its execution evidence is in the plan. The shared
contracts package provides verified common and domain transport schemas, with real
API/CommonJS and Next production-build consumer checks.

## Local harness checks

Use Node 24.10.x–24.x and pnpm 10.24.0. Install once from this directory with
`pnpm install`; see [toolchain details](docs/toolchain.md) for exact versions and caches.

```powershell
node --test tools/verification/workspace.test.mjs
node --test tools/verification/compose.test.mjs
pnpm --filter @project/contracts exec vitest run src/common.test.ts
pnpm --filter @project/contracts exec vitest run src/domain.test.ts
pnpm --filter @project/contracts run build
npm.cmd --prefix apps/api run build
npm.cmd --prefix apps/api run test -- --runInBand --runTestsByPath test/harness.spec.ts
npm.cmd --prefix apps/api run test:unit
pnpm --filter @project/web exec vitest run src/app/page.test.tsx
pnpm --filter @project/web run build
```

For a local preview, use `pnpm --filter @project/web run dev --hostname 127.0.0.1`.
The preparation page shows API/database readiness and a working Check again action. After the API build, run
`npm.cmd --prefix apps/api run start` for a loopback-only HTTP server at
`127.0.0.1:3001` (optional process-only `PORT` override). SETUP-05 supplies the
request boundary and response/logging infrastructure. SETUP-06.1 adds default
operator authentication and capability guards. Startup requires process-supplied
`LOCAL_DEMO_MODE=true`, `OPERATOR_JWT_SECRET` (canonical base64url encoding of
32-64 random bytes), `OPERATOR_JWT_ISSUER`, and `OPERATOR_JWT_AUDIENCE`.
There is no default secret or implicit `.env` loading in Nest. Supply `DATABASE_URL`
for the existing provider. Global strict validation, safe RFC-9457 problems and
public `GET /v1/health` are implemented; domain endpoints remain future phases.
To run browser smoke tests after building, use
`pnpm exec playwright test tests/e2e/foundation.spec.ts` with installed Playwright
Chromium, or set `PLAYWRIGHT_CHANNEL=chrome` to use an installed Chrome.

Compose verification checks configuration only and needs the Docker Compose CLI.
No containers or migrations are started by these checks. See the disposable-service
section in [toolchain details](docs/toolchain.md) before any future environment run.

The full API `test` suite includes database integration tests and requires an
explicit `TEST_DATABASE_URL` plus the reviewed installed schema and role boundary.
INGESTION-01 additionally requires the guarded migration-role configuration for
its owner/runtime checks. Use `test:unit` for checks without PostgreSQL.

SETUP-05's HTTP checks need no database:

```powershell
npm.cmd --prefix apps/api run test -- --runInBand --runTestsByPath test/request-boundary.spec.ts test/interceptors.spec.ts
```

The native JSON and URL-encoded parsers enforce a 256 KiB byte limit and reject
compressed content. Raw bytes remain available before guards. Success responses
use the shared envelope and validated pagination metadata. Request logs contain
safe correlation/method/handler/status/duration fields, excluding request payloads,
headers, path values and query strings. The global RFC-9457 filter covers parser, guard, validation and handler failures.

Operator auth checks use synthetic process-only credentials and need no database:

```powershell
npm.cmd --prefix apps/api run test -- --runInBand --runTestsByPath test/operator-auth.spec.ts test/operator-authz.spec.ts
```

Protected routes require one bearer JWT with the configured issuer/audience,
HS256 signature, subject `demo-operator`, integer `iat`/`exp`, and a lifetime of
at most 15 minutes. Signed capability claims must be a subset of the server's
fixed allowlist. The browser must never receive this credential. Expired tokens
require trusted local reprovisioning; login, refresh and provisioning endpoints
are not added. Only explicit public-route metadata bypasses operator auth;
webhook signature verification is independent.

## Git workflow

- `development` is the integration and default working branch.
- Create task branches from `development` and merge reviewed pull requests back into it.
- Promote reviewed releases from `development` to `production` through a pull request.
- Follow the applicable `.claude/` skills and rules for each task.

## P0 trusted local connection

Set explicit `LOCAL_DEMO_MODE=true` and canonical loopback `APP_URL`/`API_URL`
origins in the server process (for example the normal app/API ports). Supply the
configured issuer/audience and a random canonical base64url signing key only to
the API and trusted provisioning process. Never place secrets in `NEXT_PUBLIC_`
variables, browser storage, source files, command arguments or documentation.

Start the built Next app through the trusted launcher after configuring that
process environment:

```powershell
pnpm run demo:provision -- node apps/web/node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3100
```

The launcher issues a 15-minute operator credential in memory and passes it to
its explicit child as `OPERATOR_JWT`; it removes the signing key from the child.
It prints no token and writes no credential files. Re-run it to reprovision after
expiry. There are no login, registration, refresh or issuance HTTP endpoints.
Normal web dev/start scripts bind to loopback. Health is public and does not need
an operator token; protected financial browser actions are first verified in P1.

The BFF initially permits only GET `/api/v1/health`, validates local Host/Origin,
denies queries and unsupported methods, filters headers, bounds upstream work,
and rebuilds shared success/problem responses. The page retains its preparation
message; a successful database probe does not claim financial-feature readiness.
This local synthetic-data trust model is not approved for public deployment.

After production builds, these owned-service commands run actual PostgreSQL
checks and browser outage/recovery proof. Docker and installed Chrome are needed;
set `PLAYWRIGHT_CHANNEL` to another installed supported channel if required.
They create a uniquely named Compose project, stop only its services, retain its
volume/data, and do not migrate, truncate, reset or delete anything. Port 55432
must be free. The browser runner provisions its Next credential using DEMO-01.

```powershell
node tools/verification/p0-services.mjs backend
node tools/verification/p0-services.mjs browser
```

See [UX-CONTRACT.md](UX-CONTRACT.md), [DESIGN.md](DESIGN.md), and the current
[execution handoff](docs/execution.md) for maintained behavior and actual evidence.

## INGESTION-01 migration verification gate

The inbox schema and migrations are verified against owned PostgreSQL after
scoped Gate C approval; the final full API suite passed 157/157 tests. [The execution review](docs/ingestion-01-migration-review.md) contains
the exact SQL, role/grant scope, fingerprinted inputs, disposable target and guarded
command. Running a marker/CLI flag alone never substitutes for that approval.
No migrations are applied automatically by API startup, tests or Compose startup.
