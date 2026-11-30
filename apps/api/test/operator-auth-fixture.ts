import { randomBytes } from 'node:crypto';

import { ConfigService } from '@nestjs/config';

/** Synthetic process-only credentials, never loaded from a developer environment. */
export function buildOperatorConfiguration(overrides: Record<string, unknown> = {}): ConfigService {
  return new ConfigService({
    LOCAL_DEMO_MODE: 'true', OPERATOR_JWT_SECRET: randomBytes(32).toString('base64url'),
    DATABASE_URL: 'postgresql://unused:unused@127.0.0.1:55432/ledgersentinel_test',
    OPERATOR_JWT_ISSUER: 'urn:ledgersentinel:test', OPERATOR_JWT_AUDIENCE: 'urn:ledgersentinel:api',
    ...overrides,
  });
}
