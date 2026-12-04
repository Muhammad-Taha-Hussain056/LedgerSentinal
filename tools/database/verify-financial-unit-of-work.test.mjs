import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { requireApproval, verifyReview, awaitBootstrapReady, formatVerificationFailure } from './verify-financial-unit-of-work.mjs';

test('requires the exact task acknowledgement and explicit reviewed migration flag', () => {
  assert.throws(() => requireApproval([], {}));
  assert.throws(() => requireApproval(['--apply-reviewed-ledger-uow'], {}));
  assert.throws(() => requireApproval(['--apply-reviewed-ledger-uow', 'extra'], { ALLOW_TEST_DATABASE_MIGRATIONS: 'reviewed' }));
  assert.doesNotThrow(() => requireApproval(['--apply-reviewed-ledger-uow'], { ALLOW_TEST_DATABASE_MIGRATIONS: 'reviewed' }));
});
test('refuses the historical UOW package after shared domain/application changes', () => {
  const manifest = JSON.parse(readFileSync('tools/database/ledger-02.2-review.json', 'utf8'));
  // Executed UOW packet stays frozen; new domain/application inputs are reviewed separately.
  assert.throws(() => verifyReview(manifest));
  assert.throws(() => verifyReview({ ...manifest, target: 'remote/production' }));
  const files = { ...manifest.files, 'apps/api/drizzle/0000_inbox_schema.sql': 'changed' };
  assert.throws(() => verifyReview({ ...manifest, files }));
  assert.throws(() => verifyReview({ ...manifest, files: { ...manifest.files, '.env': 'forbidden' } }));
});
test('CLI refuses execution before Docker/PG access and never echoes process secrets', () => {
  const marker = 'synthetic-secret-not-for-output';
  const result = spawnSync(process.execPath, ['tools/database/verify-financial-unit-of-work.mjs'], {
    env: { ...process.env, ALLOW_TEST_DATABASE_MIGRATIONS: '', POSTGRES_PASSWORD: marker },
    encoding: 'utf8', windowsHide: true,
  });
  assert.equal(result.status, 1);
  assert.ok(!`${result.stdout}${result.stderr}`.includes(marker));
  assert.match(result.stderr, /LEDGER-02.2 verification stopped/);
});

test('reports only fixed stages and safe codes, never raw diagnostic messages', () => {
  assert.equal(formatVerificationFailure({ verificationStage: 'connect', code: 'ETIMEDOUT', message: 'private connection secret' }), 'stage=connect code=ETIMEDOUT');
  assert.equal(formatVerificationFailure({ verificationStage: 'private secret', code: 'private secret' }), 'stage=preflight code=unknown');
});
test('waits for bounded host TCP readiness using read-only probes only', async () => {
  let attempts = 0;
  await awaitBootstrapReady(async () => { attempts += 1; if (attempts < 3) throw { code: 'ECONNREFUSED' }; }, async () => {});
  assert.equal(attempts, 3);
  attempts = 0;
  await assert.rejects(awaitBootstrapReady(async () => { attempts += 1; throw { code: 'ETIMEDOUT' }; }, async () => {}));
  assert.equal(attempts, 5);
});
test('never retries authentication or SQL/unknown errors during readiness', async () => {
  for (const error of [{ code: '28P01' }, { code: '23514' }, new Error('private diagnostic')]) {
    let attempts = 0;
    await assert.rejects(awaitBootstrapReady(async () => { attempts += 1; throw error; }, async () => {}));
    assert.equal(attempts, 1);
  }
});
