import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

// Own one uniquely named disposable stack. Stop it; retain its volume and data.
const project = `ledgersentinel-p0-${Date.now()}`;
const password = randomBytes(32).toString('hex');
const env = { ...process.env, COMPOSE_ENV_FILES: '.env.example', POSTGRES_PASSWORD: password,
  TEST_DATABASE_URL: `postgresql://ledger_test:${password}@127.0.0.1:55432/ledgersentinel_test`,
  LOCAL_DEMO_MODE: 'true', OPERATOR_JWT_SECRET: randomBytes(32).toString('base64url'),
  OPERATOR_JWT_ISSUER: 'urn:ledgersentinel:local', OPERATOR_JWT_AUDIENCE: 'urn:ledgersentinel:api',
  APP_URL: 'http://127.0.0.1:3100', API_URL: 'http://127.0.0.1:3101', PORT: '3101',
  P0_COMPOSE_PROJECT: project, PLAYWRIGHT_CHANNEL: process.env.PLAYWRIGHT_CHANNEL ?? 'chrome',
};
env.DATABASE_URL = env.TEST_DATABASE_URL;
function run(command, args, options = {}) {
  const child = spawn(command, args, { env, stdio: 'inherit', windowsHide: true, ...options });
  return new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code) => code === 0 ? resolve() : reject(new Error(`${command} exited ${code}`)));
  });
}
let api;
let apiOutput = '';
try {
  console.log(`Owned PostgreSQL project: ${project}`);
  await run('docker', ['compose', '--file', 'docker-compose.yml', '--env-file', '.env.example', '-p', project, 'up', '-d', '--wait', 'postgres']);
  if (process.argv[2] === 'browser') {
    api = spawn(process.execPath, ['apps/api/dist/main.js'], { env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    api.stdout.on('data', (chunk) => { apiOutput = (apiOutput + chunk.toString()).slice(-12000); });
    api.stderr.on('data', (chunk) => { apiOutput = (apiOutput + chunk.toString()).slice(-12000); });
    let ready = false;
    for (let i = 0; i < 160; i++) {
      try { const response = await fetch(`${env.API_URL}/v1/health`); if (response.ok) { ready = true; break; } }
      catch { /* Startup is bounded by this loop. */ }
      await delay(250);
    }
    if (!ready) {
      for (const secret of [password, env.OPERATOR_JWT_SECRET]) apiOutput = apiOutput.replaceAll(secret, '[redacted]');
      console.error(apiOutput);
      throw new Error('Owned API did not become ready');
    }
    await run(process.execPath, ['--import', 'tsx', 'tools/demo/provision-operator.ts', '--',
      process.execPath, 'node_modules/@playwright/test/cli.js', 'test']);
  } else {
    await run(process.execPath, ['apps/api/node_modules/jest/bin/jest.js', '--config', 'apps/api/jest.config.cjs', '--runInBand']);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'P0 verification failed');
  process.exitCode = 1;
} finally {
  api?.kill();
  await run('docker', ['compose', '--file', 'docker-compose.yml', '--env-file', '.env.example', '-p', project, 'stop', 'postgres'])
    .catch(() => { console.error('Owned PostgreSQL stop failed'); process.exitCode = 1; });
}
