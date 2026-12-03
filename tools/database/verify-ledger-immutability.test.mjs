import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { requireApproval, verifyReview } from './verify-ledger-immutability.mjs';

test('requires the exact task acknowledgement and explicit reviewed migration flag', () => {
  assert.throws(() => requireApproval([], {}));
  assert.throws(() => requireApproval(['--apply-reviewed-ledger-01.2'], {}));
  assert.throws(() => requireApproval(['--apply-reviewed-ledger-01.2', 'extra'], { ALLOW_TEST_DATABASE_MIGRATIONS: 'reviewed' }));
  assert.doesNotThrow(() => requireApproval(['--apply-reviewed-ledger-01.2'], { ALLOW_TEST_DATABASE_MIGRATIONS: 'reviewed' }));
});
test('refuses the historical package after later invariant metadata changes', () => {
  const manifest = JSON.parse(readFileSync('tools/database/ledger-01.2-review.json', 'utf8'));
  // Preserve the executed 01.2 fingerprints; invariant installation uses its own packet.
  assert.throws(() => verifyReview(manifest));
  assert.throws(() => verifyReview({ ...manifest, target: 'remote/production' }));
  const files = { ...manifest.files, 'apps/api/drizzle/0000_inbox_schema.sql': 'changed' };
  assert.throws(() => verifyReview({ ...manifest, files }));
  assert.throws(() => verifyReview({ ...manifest, files: { ...manifest.files, '.env': 'forbidden' } }));
});
test('CLI refuses execution before Docker/PG access and never echoes process secrets', () => {
  const marker = 'synthetic-secret-not-for-output';
  const result = spawnSync(process.execPath, ['tools/database/verify-ledger-immutability.mjs'], {
    env: { ...process.env, ALLOW_TEST_DATABASE_MIGRATIONS: '', POSTGRES_PASSWORD: marker },
    encoding: 'utf8', windowsHide: true,
  });
  assert.equal(result.status, 1);
  assert.ok(!`${result.stdout}${result.stderr}`.includes(marker));
  assert.match(result.stderr, /LEDGER-01.2 verification stopped/);
});
