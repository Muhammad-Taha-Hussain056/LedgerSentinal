import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const PROJECT = 'ledgersentinel-p1-ledger-reads-20261203';
export const REVIEW_FILES = [
  'docker-compose.yml', '.env.example', '.npmrc', 'pnpm-lock.yaml',
  'apps/api/package.json', 'apps/api/jest.config.cjs', 'apps/api/drizzle.config.ts',
  'apps/api/drizzle.migrate.config.ts', 'apps/api/src/database/database-configuration.ts',
  'apps/api/drizzle/0000_inbox_schema.sql', 'apps/api/drizzle/0001_inbox_immutability.sql',
  'apps/api/drizzle/meta/_journal.json', 'apps/api/drizzle/meta/0000_snapshot.json',
  'apps/api/drizzle/meta/0001_snapshot.json',
  'tools/database/ingestion-01-bootstrap.sql', 'tools/database/ingestion-01-runtime-grants.sql',
  'tools/database/verify-ledger-reads.mjs', 'apps/api/src/database/schema/webhook-events.schema.ts',
  'apps/api/src/database/schema/index.ts', 'apps/api/test/inbox-schema.int.spec.ts',
  'apps/api/test/inbox-schema-harness.ts', 'apps/api/test/inbox-schema-fixture.ts',
  'apps/api/test/health-http.int.spec.ts',
  'apps/api/drizzle/0002_ledger_accounts_journals.sql', 'apps/api/drizzle/meta/0002_snapshot.json',
  'apps/api/src/database/schema/accounts.schema.ts', 'apps/api/src/database/schema/journal-entries.schema.ts',
  'apps/api/test/journal-schema.int.spec.ts', 'tools/database/ledger-01.1-runtime-grants.sql',
  'apps/api/drizzle/0003_ledger_postings.sql', 'apps/api/drizzle/0004_ledger_immutability.sql',
  'apps/api/drizzle/meta/0003_snapshot.json', 'apps/api/drizzle/meta/0004_snapshot.json',
  'apps/api/src/database/schema/postings.schema.ts', 'apps/api/test/ledger-immutability.int.spec.ts',
  'tools/database/ledger-01.2-runtime-grants.sql',
  'apps/api/drizzle/0005_ledger_balance_and_reversal.sql', 'apps/api/drizzle/meta/0005_snapshot.json',
  'apps/api/test/ledger-balance.int.spec.ts', 'apps/api/test/ledger-reversal-invariant.int.spec.ts',
  'apps/api/test/ledger-invariant-fixture.ts', 'tools/database/ledger-01.3-runtime-grants.sql',
  'apps/api/src/database/database.module.ts', 'apps/api/src/database/database.provider.ts',
  'apps/api/src/database/repositories/accounts.repository.ts',
  'apps/api/src/database/repositories/journal-entries.repository.ts',
  'apps/api/src/database/repositories/ledger-read-mapping.ts',
  'apps/api/src/ledger/domain/ledger.port.ts', 'apps/api/src/ledger/domain/ledger.repository.port.ts',
  'apps/api/test/ledger-repositories.int.spec.ts', 'apps/api/test/ledger-read-mapping.spec.ts',
  'packages/contracts/src/index.ts', 'packages/contracts/src/ledger.ts',
  'packages/contracts/src/money.ts', 'packages/contracts/src/domain-primitives.ts',
  'packages/contracts/src/pagination.ts', 'packages/contracts/src/problem.ts',
];
export function requireApproval(args, env) {
  if (args.length !== 1 || args[0] !== '--verify-reviewed-ledger-reads' ||
      env.ALLOW_TEST_DATABASE_MIGRATIONS !== 'reviewed') {
    throw new Error('Explicit reviewed LEDGER-02.1 execution approval required');
  }
}
export function verifyReview(manifest) {
  if (manifest.task !== 'LEDGER-02.1' || manifest.project !== PROJECT ||
      manifest.target !== '127.0.0.1:55432/ledgersentinel_test' ||
      Object.keys(manifest.files ?? {}).length !== REVIEW_FILES.length) {
    throw new Error('Invalid LEDGER-02.1 review package');
  }
  for (const path of REVIEW_FILES) {
    const content = readFileSync(resolve(ROOT, path), 'utf8').replaceAll('\r\n', '\n');
    const digest = createHash('sha256').update(content).digest('hex');
    if (manifest.files[path] !== digest) throw new Error('LEDGER-02.1 review package changed');
  }
}
function run(command, args, env, quiet = false) {
  return new Promise((resolveExit, reject) => {
    const child = spawn(command, args, { cwd: ROOT, env, windowsHide: true,
      stdio: quiet ? ['ignore', 'pipe', 'ignore'] : 'inherit' });
    let output = '';
    child.stdout?.on('data', (chunk) => { output += chunk.toString(); });
    child.once('error', () => reject(new Error('Owned verification command could not start')));
    child.once('exit', (code) => code === 0 ? resolveExit(output.trim()) :
      reject(new Error('Owned verification command failed; credentials were not printed')));
  });
}

export async function verifyLedgerReads(args, processEnvironment) {
  requireApproval(args, processEnvironment);
  const manifest = JSON.parse(readFileSync(resolve(ROOT, 'tools/database/ledger-02.1-review.json'), 'utf8'));
  verifyReview(manifest);
  const password = randomBytes(32).toString('hex');
  const migratorPassword = randomBytes(32).toString('hex');
  const runtimePassword = randomBytes(32).toString('hex');
  const composeEnv = { ...processEnvironment, POSTGRES_PASSWORD: password, COMPOSE_ENV_FILES: '.env.example' };
  const compose = ['compose', '--file', 'docker-compose.yml', '--env-file', '.env.example', '-p', PROJECT];
  const existing = await run('docker', [...compose, 'ps', '-a', '-q'], composeEnv, true);
  const volumes = await run('docker', ['volume', 'ls', '--filter', `label=com.docker.compose.project=${PROJECT}`, '-q'], composeEnv, true);
  if (existing || volumes) throw new Error('Owned review namespace already exists; reuse/reset is forbidden');
  const apiRequire = createRequire(resolve(ROOT, 'apps/api/package.json'));
  const { Pool } = apiRequire('pg');
  let admin;
  let owner;
  let owned = false;
  try {
    owned = true;
    await run('docker', [...compose, 'up', '-d', '--wait', 'postgres'], composeEnv);
    admin = new Pool({ connectionString: `postgresql://ledger_test:${password}@127.0.0.1:55432/ledgersentinel_test`,
      max: 1, connectionTimeoutMillis: 3000 });
    await admin.query('BEGIN');
    try {
      await admin.query(readFileSync(resolve(ROOT, 'tools/database/ingestion-01-bootstrap.sql'), 'utf8'));
      // SQL identifiers are fixed; secret values are parameters and safely quoted inside the server.
      await admin.query(`SELECT set_config('ledgersentinel.migrator_password', $1, true),
        set_config('ledgersentinel.runtime_password', $2, true)`, [migratorPassword, runtimePassword]);
      await admin.query(`DO $passwords$ BEGIN
        EXECUTE format('ALTER ROLE ledgersentinel_migrator PASSWORD %L', current_setting('ledgersentinel.migrator_password'));
        EXECUTE format('ALTER ROLE ledgersentinel_runtime PASSWORD %L', current_setting('ledgersentinel.runtime_password'));
        END $passwords$`);
      await admin.query('COMMIT');
    } catch { await admin.query('ROLLBACK'); throw new Error('Owned role initialization failed'); }
    const runtimeUrl = `postgresql://ledgersentinel_runtime:${runtimePassword}@127.0.0.1:55432/ledgersentinel_test`;
    const ownerUrl = `postgresql://ledgersentinel_migrator:${migratorPassword}@127.0.0.1:55432/ledgersentinel_test`;
    const testEnv = { ...processEnvironment, DATABASE_URL: runtimeUrl, TEST_DATABASE_URL: runtimeUrl,
      MIGRATION_DATABASE_URL: ownerUrl, ALLOW_TEST_DATABASE_MIGRATIONS: 'reviewed' };
    const npmCli = resolve(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js');
    await run(process.execPath, [npmCli, '--prefix', 'apps/api', 'run', 'db:migrate'], testEnv, true);
    owner = new Pool({ connectionString: ownerUrl, max: 1, connectionTimeoutMillis: 3000 });
    await owner.query(readFileSync(resolve(ROOT, 'tools/database/ingestion-01-runtime-grants.sql'), 'utf8'));
    await owner.query(readFileSync(resolve(ROOT, 'tools/database/ledger-01.1-runtime-grants.sql'), 'utf8'));
    await owner.query(readFileSync(resolve(ROOT, 'tools/database/ledger-01.2-runtime-grants.sql'), 'utf8'));
    await owner.query(readFileSync(resolve(ROOT, 'tools/database/ledger-01.3-runtime-grants.sql'), 'utf8'));
    await run(process.execPath, ['apps/api/node_modules/jest/bin/jest.js', '--config', 'apps/api/jest.config.cjs', '--runInBand'], testEnv);
    process.stdout.write(`Verified owned LEDGER-02.1 project: ${PROJECT}\n`);
  } finally {
    const closed = await Promise.allSettled([admin?.end(), owner?.end()]);
    if (owned) await run('docker', [...compose, 'stop', 'postgres'], composeEnv);
    if (closed.some((result) => result.status === 'rejected')) throw new Error('Owned connection shutdown failed');
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { await verifyLedgerReads(process.argv.slice(2), process.env); }
  catch { process.stderr.write('LEDGER-02.1 verification stopped. Approval, unchanged package and a fresh owned target are required.\n'); process.exitCode = 1; }
}
