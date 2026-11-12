import { ConfigService } from '@nestjs/config';
import {
  databasePoolOptions, migrationDatabaseUrl, requireTestDatabaseUrl,
} from '../src/database/database-configuration';

const testUrl = 'postgresql://ledger_test:unit-only@127.0.0.1:55432/ledgersentinel_test';

function configuration(values: Record<string, unknown> = {}) {
  return new ConfigService({
    DATABASE_URL: null, MIGRATION_DATABASE_URL: null, ALLOW_TEST_DATABASE_MIGRATIONS: null,
    DATABASE_POOL_MAX: '5', DATABASE_CONNECT_TIMEOUT_MS: '3000', DATABASE_IDLE_TIMEOUT_MS: '10000',
    ...Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value ?? null])),
  });
}

describe('database configuration boundaries', () => {
  it('requires runtime credentials without exposing them', () => {
    expect(() => databasePoolOptions(configuration())).toThrow('Invalid database configuration');
    expect(() => databasePoolOptions(configuration({ DATABASE_URL: 'secret-invalid' })))
      .toThrow('Invalid database configuration');
  });

  it('bounds pool resources and takes the URL from ConfigService', () => {
    expect(databasePoolOptions(configuration({ DATABASE_URL: testUrl }))).toMatchObject({
      connectionString: testUrl, max: 5, connectionTimeoutMillis: 3000, idleTimeoutMillis: 10000,
    });
    for (const max of ['0', '101', '1.5', 'NaN']) {
      expect(() => databasePoolOptions(configuration({ DATABASE_URL: testUrl, DATABASE_POOL_MAX: max })))
        .toThrow('Invalid database configuration');
    }
  });

  it('accepts only the owned loopback disposable database', () => {
    expect(requireTestDatabaseUrl(testUrl)).toBe(testUrl);
  });

  it.each([
    undefined, '', 'not-a-url', testUrl.replace('postgresql:', 'http:'),
    testUrl.replace('127.0.0.1', 'example.com'), testUrl.replace('55432', '5432'),
    testUrl.replace('ledgersentinel_test', 'production'), `${testUrl}?host=example.com`,
    `${testUrl}#fragment`, testUrl.replace('/ledgersentinel_test', '/%6cedgersentinel_test'),
    testUrl.replace('ledger_test:unit-only', 'ledger_test'), `${testUrl}/other`,
  ])('refuses unsafe targets before a connection is created (case %#)', (url) => {
    expect(() => requireTestDatabaseUrl(url)).toThrow('Invalid disposable test database configuration');
  });

  it('requires explicit migration authorization and a separate role on the test target', () => {
    const values = {
      DATABASE_URL: testUrl,
      MIGRATION_DATABASE_URL: testUrl.replace('ledger_test:', 'ledger_migrator:'),
      ALLOW_TEST_DATABASE_MIGRATIONS: 'reviewed',
    };
    expect(migrationDatabaseUrl(configuration(values))).toBe(values.MIGRATION_DATABASE_URL);
    for (const overrides of [
      { MIGRATION_DATABASE_URL: undefined },
      { MIGRATION_DATABASE_URL: testUrl },
      { ALLOW_TEST_DATABASE_MIGRATIONS: undefined },
      { MIGRATION_DATABASE_URL: values.MIGRATION_DATABASE_URL.replace('127.0.0.1', 'example.com') },
    ]) {
      expect(() => migrationDatabaseUrl(configuration({ ...values, ...overrides })))
        .toThrow('Invalid migration database configuration');
    }
  });
});
