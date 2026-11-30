import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

import { OPERATOR_CAPABILITIES } from '../../apps/api/src/interfaces/actor-context.interface';
import { provisionOperator } from './provision-operator';

const apiRequire = createRequire(resolve(__dirname, '../../apps/api/package.json'));
const { JwtService } = apiRequire('@nestjs/jwt') as {
  JwtService: new () => { verify(token: string, options: Record<string, unknown>): Record<string, unknown> };
};
function configuration(overrides: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv {
  return { LOCAL_DEMO_MODE: 'true', APP_URL: 'http://127.0.0.1:3100', API_URL: 'http://127.0.0.1:3001',
    OPERATOR_JWT_SECRET: randomBytes(32).toString('base64url'),
    OPERATOR_JWT_ISSUER: 'urn:ledgersentinel:test', OPERATOR_JWT_AUDIENCE: 'urn:ledgersentinel:api',
    ...overrides };
}

test('provisions a real short-lived HS256 credential with fixed actor and server-owned capabilities', () => {
  const env = configuration();
  const token = provisionOperator(env);
  const claims = new JwtService().verify(token, { secret: Buffer.from(env.OPERATOR_JWT_SECRET ?? '', 'base64url'),
    algorithms: ['HS256'], issuer: env.OPERATOR_JWT_ISSUER, audience: env.OPERATOR_JWT_AUDIENCE });
  assert.equal(claims.sub, 'demo-operator');
  assert.deepEqual(claims.capabilities, [...OPERATOR_CAPABILITIES]);
  assert.equal(typeof claims.iat, 'number');
  assert.equal(typeof claims.exp, 'number');
  assert.equal(Number(claims.exp) - Number(claims.iat), 900);
  assert.ok(Number(claims.iat) <= Math.floor(Date.now() / 1000));
});

for (const overrides of [
  { LOCAL_DEMO_MODE: undefined }, { LOCAL_DEMO_MODE: 'false' },
  { OPERATOR_JWT_SECRET: undefined }, { OPERATOR_JWT_SECRET: 'weak' },
  { OPERATOR_JWT_ISSUER: undefined }, { OPERATOR_JWT_AUDIENCE: '' },
  { APP_URL: 'http://example.com' }, { API_URL: 'https://example.com' },
  { API_URL: 'http://127.0.0.1:3001/private' }, { APP_URL: 'http://user:pass@127.0.0.1' },
  { APP_URL: 'http://127.0.0.1?token=private' }, { API_URL: 'http://127.0.0.2' },
]) {
  test(`rejects unsafe configuration ${JSON.stringify(Object.keys(overrides))}`, () => {
    assert.throws(() => provisionOperator(configuration(overrides)), /Invalid local operator provisioning configuration/);
  });
}

test('trusted CLI passes token only in child environment, removes key, and emits no credentials', () => {
  const env = { ...process.env, ...configuration() };
  const child = spawnSync(process.execPath, ['--import', 'tsx', resolve(__dirname, 'provision-operator.ts'), '--',
    process.execPath, '-e', "if (!process.env.OPERATOR_JWT || process.env.OPERATOR_JWT_SECRET) process.exit(4); process.stdout.write('Local server credential received.\\n');"],
  { env, encoding: 'utf8', timeout: 45_000 });
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stdout, 'Local server credential received.\n');
  assert.equal(child.stderr, '');
  assert.ok(!child.stdout.includes(env.OPERATOR_JWT_SECRET ?? 'unreachable'));
  assert.ok(!child.stdout.includes('eyJ'));
});

test('CLI requires an explicit child command and reports failures without secret values', () => {
  const env = { ...process.env, ...configuration() };
  const child = spawnSync(process.execPath, ['--import', 'tsx', resolve(__dirname, 'provision-operator.ts')],
    { env, encoding: 'utf8', timeout: 45_000 });
  assert.equal(child.status, 1);
  assert.equal(child.stdout, '');
  assert.equal(child.stderr, 'Local operator provisioning failed.\n');
});
