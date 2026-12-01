import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';

import { healthResponseSchema, problemSchema } from '@project/contracts';

import { AppModule } from '../src/app.module';
import { requireTestDatabaseUrl } from '../src/database/database-configuration';
import { configureHttpApplication } from '../src/main';
import { buildOperatorConfiguration } from './operator-auth-fixture';

// Includes Nest startup, a bounded dependency probe (up to 6s), and pool shutdown.
jest.setTimeout(15000);

describe('composed health with real PostgreSQL', () => {
  it('probes the guarded target through the real application module', async () => {
    const url = requireTestDatabaseUrl(process.env.TEST_DATABASE_URL);
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ConfigService).useValue(buildOperatorConfiguration({ DATABASE_URL: url })).compile();
    const app = module.createNestApplication<NestExpressApplication>({ rawBody: true, logger: false });
    try {
      configureHttpApplication(app);
      await app.listen(0, '127.0.0.1');
      const response = await fetch(`${await app.getUrl()}/v1/health`);
      expect(response.status).toBe(200);
      expect(healthResponseSchema.parse(await response.json()).data.status).toBe('ok');
    } finally { await app.close(); }
  });
  it('returns a sanitized problem for an unreachable loopback test database', async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ConfigService).useValue(buildOperatorConfiguration({
        DATABASE_URL: 'postgresql://unused:unused@127.0.0.1:1/ledgersentinel_test',
        DATABASE_CONNECT_TIMEOUT_MS: '100',
      })).compile();
    const app = module.createNestApplication<NestExpressApplication>({ rawBody: true, logger: false });
    try {
      configureHttpApplication(app);
      await app.listen(0, '127.0.0.1');
      const response = await fetch(`${await app.getUrl()}/v1/health`);
      expect(response.status).toBe(503);
      const body: unknown = await response.json();
      expect(problemSchema.parse(body).code).toBe('DEPENDENCY_UNAVAILABLE');
      expect(JSON.stringify(body)).not.toMatch(/postgresql|unused|ECONNREFUSED/);
    } finally { await app.close(); }
  });
});
