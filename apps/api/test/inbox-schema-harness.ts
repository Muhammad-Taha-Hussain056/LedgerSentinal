import { ConfigService } from '@nestjs/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import { Pool } from 'pg';

import { migrationDatabaseUrl, requireTestDatabaseUrl } from '../src/database/database-configuration';
import { createDatabaseHarness } from './database-harness';

type Transaction = Parameters<Parameters<NodePgDatabase['transaction']>[0]>[0];

/** Never creates roles/tables, migrates, truncates or resets. Requires the approved installed package. */
export async function createInboxSchemaHarness() {
  const runtimeUrl = requireTestDatabaseUrl(process.env.TEST_DATABASE_URL);
  const ownerUrl = migrationDatabaseUrl(new ConfigService({ DATABASE_URL: runtimeUrl,
    MIGRATION_DATABASE_URL: process.env.MIGRATION_DATABASE_URL,
    ALLOW_TEST_DATABASE_MIGRATIONS: process.env.ALLOW_TEST_DATABASE_MIGRATIONS }));
  if (new URL(runtimeUrl).username !== 'ledgersentinel_runtime' ||
      new URL(ownerUrl).username !== 'ledgersentinel_migrator') {
    throw new Error('Reviewed inbox test roles required');
  }
  const runtime = await createDatabaseHarness(runtimeUrl);
  const ownerPool = new Pool({ connectionString: ownerUrl, max: 2, connectionTimeoutMillis: 3000,
    statement_timeout: 5000, query_timeout: 6000 });
  return { runtime: runtime.database.orm, owner: drizzle({ client: ownerPool }),
    async close() { await Promise.all([runtime.close(), ownerPool.end()]); } };
}

export function postgresCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  if ('code' in error && typeof error.code === 'string') return error.code;
  return 'cause' in error ? postgresCode(error.cause) : undefined;
}

/** Test data and deliberately rejected statements remain inside rollback-only transactions. */
export async function rollback(db: NodePgDatabase, work: (tx: Transaction) => Promise<void>): Promise<void> {
  const marker = new Error('Rollback test fixture');
  await expect(db.transaction(async (tx) => { await work(tx); throw marker; })).rejects.toBe(marker);
}

export async function rejectsStatement(tx: Transaction, work: () => PromiseLike<unknown>, code: string) {
  await tx.execute(sql`SAVEPOINT rejected_input`);
  let failure: unknown;
  try { await work(); } catch (error) { failure = error; }
  await tx.execute(sql`ROLLBACK TO SAVEPOINT rejected_input`);
  await tx.execute(sql`RELEASE SAVEPOINT rejected_input`);
  expect(postgresCode(failure)).toBe(code);
}
