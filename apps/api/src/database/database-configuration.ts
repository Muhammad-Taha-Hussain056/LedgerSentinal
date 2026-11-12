import { ConfigService } from '@nestjs/config';
import type { PoolConfig } from 'pg';

export class DatabaseConfigurationError extends Error {
  constructor(message = 'Invalid database configuration') {
    super(message);
    this.name = 'DatabaseConfigurationError';
  }
}

function parseDatabaseUrl(value: unknown): URL {
  try {
    if (typeof value !== 'string' || value.trim() !== value) throw new DatabaseConfigurationError();
    const url = new URL(value);
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname ||
      !url.username || !url.password || !/^\/[^/]+$/.test(url.pathname) || url.hash || url.search) {
      throw new DatabaseConfigurationError();
    }
    return url;
  } catch {
    throw new DatabaseConfigurationError();
  }
}

export function requireTestDatabaseUrl(value: unknown): string {
  try {
    const url = parseDatabaseUrl(value);
    if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
      url.port !== '55432' || url.pathname !== '/ledgersentinel_test') {
      throw new DatabaseConfigurationError();
    }
    // Return the original only after validating it; never interpolate it into errors.
    return url.href;
  } catch {
    throw new DatabaseConfigurationError('Invalid disposable test database configuration');
  }
}

function boundedInteger(config: ConfigService, key: string, fallback: number, max: number): number {
  const value: unknown = config.get(key);
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || Number(value) > max) {
    throw new DatabaseConfigurationError();
  }
  return Number(value);
}

export function databasePoolOptions(config: ConfigService): PoolConfig {
  const value: unknown = config.get('DATABASE_URL');
  const url = parseDatabaseUrl(value);
  return {
    connectionString: url.href,
    max: boundedInteger(config, 'DATABASE_POOL_MAX', 5, 100),
    connectionTimeoutMillis: boundedInteger(config, 'DATABASE_CONNECT_TIMEOUT_MS', 3000, 30000),
    idleTimeoutMillis: boundedInteger(config, 'DATABASE_IDLE_TIMEOUT_MS', 10000, 60000),
    statement_timeout: 5000,
    query_timeout: 6000,
    application_name: 'ledgersentinel-api',
  };
}

export function migrationDatabaseUrl(config: ConfigService): string {
  try {
    if (config.get<unknown>('ALLOW_TEST_DATABASE_MIGRATIONS') !== 'reviewed') {
      throw new DatabaseConfigurationError();
    }
    const runtime = new URL(requireTestDatabaseUrl(config.get<unknown>('DATABASE_URL')));
    const migration = new URL(requireTestDatabaseUrl(config.get<unknown>('MIGRATION_DATABASE_URL')));
    if (decodeURIComponent(runtime.username) === decodeURIComponent(migration.username) ||
      runtime.hostname !== migration.hostname || runtime.port !== migration.port ||
      runtime.pathname !== migration.pathname) throw new DatabaseConfigurationError();
    return migration.href;
  } catch {
    throw new DatabaseConfigurationError('Invalid migration database configuration');
  }
}
