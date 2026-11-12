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
The page is a static preparation screen. After the API build, run
`npm.cmd --prefix apps/api run start` for a loopback-only HTTP server at
`127.0.0.1:3001` (optional process-only `PORT` override). SETUP-05 supplies the
request boundary and response/logging infrastructure; domain endpoints, operator
authentication, global validation/problem mapping, and health remain later tasks.
To run browser smoke tests after building, use
`pnpm exec playwright test tests/e2e/foundation.spec.ts` with installed Playwright
Chromium, or set `PLAYWRIGHT_CHANNEL=chrome` to use an installed Chrome.

Compose verification checks configuration only and needs the Docker Compose CLI.
No containers or migrations are started by these checks. See the disposable-service
section in [toolchain details](docs/toolchain.md) before any future environment run.

The full API `test` suite includes database integration tests and requires an
explicit `TEST_DATABASE_URL`. Use `test:unit` for checks without PostgreSQL.

SETUP-05's HTTP checks need no database:

```powershell
npm.cmd --prefix apps/api run test -- --runInBand --runTestsByPath test/request-boundary.spec.ts test/interceptors.spec.ts
```

The native JSON and URL-encoded parsers enforce a 256 KiB byte limit and reject
compressed content. Raw bytes remain available before guards. Success responses
use the shared envelope and validated pagination metadata. Request logs contain
safe correlation/method/handler/status/duration fields, excluding request payloads,
headers, path values and query strings. Global RFC-9457 error handling is SETUP-06.2.

## Git workflow

- `development` is the integration and default working branch.
- Create task branches from `development` and merge reviewed pull requests back into it.
- Promote reviewed releases from `development` to `production` through a pull request.
- Follow the applicable `.claude/` skills and rules for each task.
