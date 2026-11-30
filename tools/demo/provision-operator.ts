import { spawn } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

import { operatorJwtConfiguration } from '../../apps/api/src/guards/operator-jwt.configuration';
import { OPERATOR_CAPABILITIES } from '../../apps/api/src/interfaces/actor-context.interface';

const apiRequire = createRequire(resolve(__dirname, '../../apps/api/package.json'));

export class OperatorProvisioningConfigurationError extends Error {
  constructor() { super('Invalid local operator provisioning configuration'); }
}

function requireLoopbackOrigin(value: unknown): void {
  if (typeof value !== 'string') throw new OperatorProvisioningConfigurationError();
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
      url.username || url.password || url.pathname !== '/' || url.search || url.hash ||
      value !== url.origin) throw new OperatorProvisioningConfigurationError();
  } catch { throw new OperatorProvisioningConfigurationError(); }
}

/** Trusted process-only issuer. Never return this credential from an HTTP handler. */
export function provisionOperator(env: NodeJS.ProcessEnv): string {
  requireLoopbackOrigin(env.APP_URL);
  requireLoopbackOrigin(env.API_URL);
  try {
    const { ConfigService } = apiRequire('@nestjs/config') as {
      ConfigService: new (values: Record<string, unknown>) => Parameters<typeof operatorJwtConfiguration>[0];
    };
    const config = new ConfigService({ ...env });
    if (['LOCAL_DEMO_MODE', 'OPERATOR_JWT_SECRET', 'OPERATOR_JWT_ISSUER', 'OPERATOR_JWT_AUDIENCE']
      .some((key) => typeof env[key] !== 'string')) throw new OperatorProvisioningConfigurationError();
    const { secret, issuer, audience } = operatorJwtConfiguration(config);
    const issuedAt = Math.floor(Date.now() / 1000);
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({ sub: 'demo-operator', iss: issuer, aud: audience,
      iat: issuedAt, exp: issuedAt + 900, capabilities: [...OPERATOR_CAPABILITIES] })).toString('base64url');
    const signingInput = `${header}.${payload}`;
    const signature = createHmac('sha256', secret).update(signingInput).digest('base64url');
    return `${signingInput}.${signature}`;
  } catch { throw new OperatorProvisioningConfigurationError(); }
}

/** Starts only the explicit local child; bearer material never enters argv or output. */
export async function launchOperator(env: NodeJS.ProcessEnv, command: readonly string[]): Promise<number> {
  const [executable, ...args] = command;
  if (!executable || executable.startsWith('-')) throw new OperatorProvisioningConfigurationError();
  const token = provisionOperator(env);
  const childEnv: NodeJS.ProcessEnv = { ...env, OPERATOR_JWT: token };
  delete childEnv.OPERATOR_JWT_SECRET;
  return new Promise((resolveExit, reject) => {
    const child = spawn(executable, args, { env: childEnv, shell: false, stdio: 'inherit', windowsHide: true });
    child.once('error', () => reject(new OperatorProvisioningConfigurationError()));
    child.once('exit', (code) => resolveExit(code ?? 1));
  });
}

if (require.main === module) {
  const args = process.argv.slice(2);
  void (async () => {
    if (args[0] !== '--' || args.length < 2) throw new OperatorProvisioningConfigurationError();
    process.exitCode = await launchOperator(process.env, args.slice(1));
  })().catch(() => {
    process.stderr.write('Local operator provisioning failed.\n');
    process.exitCode = 1;
  });
}
