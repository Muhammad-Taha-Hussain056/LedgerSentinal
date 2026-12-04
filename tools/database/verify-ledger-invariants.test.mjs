import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { requireApproval, verifyReview } from './verify-ledger-invariants.mjs';

test('requires the exact task acknowledgement and explicit reviewed migration flag', () => {
  assert.throws(() => requireApproval([], {}));
  assert.throws(() => requireApproval(['--apply-reviewed-ledger-01.3'], {}));
  assert.throws(() => requireApproval(['--apply-reviewed-ledger-01.3', 'extra'], { ALLOW_TEST_DATABASE_MIGRATIONS: 'reviewed' }));
  assert.doesNotThrow(() => requireApproval(['--apply-reviewed-ledger-01.3'], { ALLOW_TEST_DATABASE_MIGRATIONS: 'reviewed' }));
});
test('refuses the historical package after the new UOW migration/grant revision', () => {
  const manifest = JSON.parse(readFileSync('tools/database/ledger-01.3-review.json', 'utf8'));
  // Executed fingerprints stay frozen; new lock SQL and write grants use a new review.
  assert.throws(() => verifyReview(manifest));
  assert.throws(() => verifyReview({ ...manifest, target: 'remote/production' }));
  const files = { ...manifest.files, 'apps/api/drizzle/0000_inbox_schema.sql': 'changed' };
  assert.throws(() => verifyReview({ ...manifest, files }));
  assert.throws(() => verifyReview({ ...manifest, files: { ...manifest.files, '.env': 'forbidden' } }));
});
test('CLI refuses execution before Docker/PG access and never echoes process secrets', () => {
  const marker = 'synthetic-secret-not-for-output';
  const result = spawnSync(process.execPath, ['tools/database/verify-ledger-invariants.mjs'], {
    env: { ...process.env, ALLOW_TEST_DATABASE_MIGRATIONS: '', POSTGRES_PASSWORD: marker },
    encoding: 'utf8', windowsHide: true,
  });
  assert.equal(result.status, 1);
  assert.ok(!`${result.stdout}${result.stderr}`.includes(marker));
  assert.match(result.stderr, /LEDGER-01.3 verification stopped/);
});
