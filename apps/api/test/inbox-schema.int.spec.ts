import { randomUUID } from 'node:crypto';

import { eq, sql } from 'drizzle-orm';

import { webhookEvents } from '../src/database/schema';
import { buildInboxRow } from './inbox-schema-fixture';
import { createInboxSchemaHarness, postgresCode, rejectsStatement, rollback } from './inbox-schema-harness';

describe('reviewed inbox schema in owned PostgreSQL', () => {
  let harness: Awaited<ReturnType<typeof createInboxSchemaHarness>>;
  beforeAll(async () => { harness = await createInboxSchemaHarness(); });
  afterAll(async () => { await harness?.close(); });

  it('persists default processing state and exact normalized evidence without Date/number loss', async () => {
    await rollback(harness.runtime, async (tx) => {
      const [row] = await tx.insert(webhookEvents).values(buildInboxRow()).returning();
      expect(row).toMatchObject({ status: 'PENDING', attemptCount: 0, processingVersion: 0n,
        lastErrorCode: null, processedAt: null,
        payload: { amount: '0.10', settledAt: '2026-12-01T00:00:00.123456Z' } });
      expect(typeof row?.createdAt).toBe('string');
    });
  });

  it('enforces delivery identity independently of primary keys and preserves case sensitivity', async () => {
    await rollback(harness.runtime, async (tx) => {
      const eventId = `${randomUUID()}-Case`;
      await tx.insert(webhookEvents).values(buildInboxRow(eventId));
      await rejectsStatement(tx, () => tx.insert(webhookEvents).values(buildInboxRow(eventId)), '23505');
      const second = await tx.insert(webhookEvents).values(buildInboxRow(eventId.toLowerCase())).returning();
      expect(second).toHaveLength(1);
    });
  });

  it('permits processing-only updates and retains a bigint version above the JS safe limit', async () => {
    await rollback(harness.runtime, async (tx) => {
      const [original] = await tx.insert(webhookEvents).values(buildInboxRow()).returning();
      if (!original) throw new Error('Fixture insert failed');
      const [updated] = await tx.update(webhookEvents).set({ status: 'COMPLETED', attemptCount: 1,
        processingVersion: 9007199254740993n, nextAttemptAt: '2026-12-01T00:00:00.123456Z',
        processedAt: '2026-12-01T00:00:01.123456Z', updatedAt: '2026-12-01T00:00:01.123456Z' })
        .where(eq(webhookEvents.id, original.id)).returning();
      expect(updated).toMatchObject({ status: 'COMPLETED', attemptCount: 1,
        processingVersion: 9007199254740993n, payload: original.payload, payloadHash: original.payloadHash });
      expect(updated?.nextAttemptAt).toContain('.123456');
    });
  });

  it.each([
    ['id', randomUUID()], ['provider', 'another-provider'], ['provider_event_id', 'changed-event'],
    ['event_type', 'provider.changed'], ['payload', JSON.stringify({ eventId: 'changed' })],
    ['payload_hash', 'b'.repeat(64)], ['created_at', '2026-12-02T00:00:00Z'],
  ])('engine blocks accepted %s rewrites even for the migration owner', async (column, value) => {
    await rollback(harness.owner, async (tx) => {
      const [original] = await tx.insert(webhookEvents).values(buildInboxRow()).returning();
      if (!original) throw new Error('Fixture insert failed');
      await rejectsStatement(tx, () => tx.execute(sql`UPDATE public.webhook_events
        SET ${sql.identifier(column)} = ${value} WHERE id = ${original.id}`), '23514');
      const [stored] = await tx.select().from(webhookEvents).where(eq(webhookEvents.id, original.id));
      expect(stored).toEqual(original);
    });
  });

  it.each([
    { provider: 'other' }, { providerEventId: '' }, { providerEventId: ' padded' },
    { providerEventId: '\t' }, { eventType: 'future ' }, { payloadHash: 'A'.repeat(64) },
    { payloadHash: 'short' }, { attemptCount: -1 }, { processingVersion: -1n },
    { lastErrorCode: '' }, { lastErrorCode: ' CODE' },
    { nextAttemptAt: 'infinity' }, { processedAt: '-infinity' },
  ])('rejects invalid storage input %#', async (overrides) => {
    await rollback(harness.runtime, async (tx) => {
      await rejectsStatement(tx, () => tx.insert(webhookEvents).values({ ...buildInboxRow(), ...overrides }), '23514');
    });
  });

  it('rejects invalid enums, non-object JSON and required nulls at the engine boundary', async () => {
    await rollback(harness.runtime, async (tx) => {
      await rejectsStatement(tx, () => tx.insert(webhookEvents).values({ ...buildInboxRow(), status: sql`'PROCESSING'` }), '22P02');
      await rejectsStatement(tx, () => tx.insert(webhookEvents).values({ ...buildInboxRow(), payload: sql`'[]'::jsonb` }), '23514');
      await rejectsStatement(tx, () => tx.insert(webhookEvents).values({ ...buildInboxRow(), payload: sql`'null'::jsonb` }), '23514');
      await rejectsStatement(tx, () => tx.insert(webhookEvents).values({ ...buildInboxRow(), providerEventId: sql`NULL` }), '23502');
    });
  });

  it('proves runtime ownership, membership and grants before probing denied destructive statements', async () => {
    const result = await harness.runtime.execute<{ privileged: boolean; owns_table: boolean;
      owner_member: boolean; has_memberships: boolean; truncates: boolean; creates: boolean; deletes: boolean;
      database_create: boolean; database_temp: boolean; table_owner: string; enum_owner: string; function_owner: string }>(sql`
      SELECT (r.rolsuper OR r.rolcreatedb OR r.rolcreaterole OR r.rolreplication OR r.rolbypassrls) AS privileged,
        c.relowner = r.oid AS owns_table,
        pg_get_userbyid(c.relowner) AS table_owner,
        pg_get_userbyid(t.typowner) AS enum_owner,
        pg_get_userbyid(p.proowner) AS function_owner,
        EXISTS (SELECT 1 FROM pg_auth_members m WHERE m.member = r.oid) AS has_memberships,
        has_database_privilege(current_user, current_database(), 'CREATE') AS database_create,
        has_database_privilege(current_user, current_database(), 'TEMPORARY') AS database_temp,
        pg_has_role(current_user, 'ledgersentinel_migrator', 'MEMBER') AS owner_member,
        has_table_privilege(current_user, 'public.webhook_events', 'TRUNCATE') AS truncates,
        has_schema_privilege(current_user, 'public', 'CREATE') AS creates,
        has_table_privilege(current_user, 'public.webhook_events', 'DELETE') AS deletes
      FROM pg_roles r JOIN pg_class c ON c.oid = 'public.webhook_events'::regclass
      JOIN pg_type t ON t.oid = 'public.ingestion_status'::regtype
      JOIN pg_proc p ON p.oid = 'public.enforce_webhook_event_immutability()'::regprocedure
      WHERE r.rolname = current_user`);
    expect(result.rows).toEqual([{ privileged: false, owns_table: false, owner_member: false,
      has_memberships: false, database_create: false, database_temp: false,
      table_owner: 'ledgersentinel_migrator', enum_owner: 'ledgersentinel_migrator',
      function_owner: 'ledgersentinel_migrator', truncates: false, creates: false, deletes: false }]);
    await rollback(harness.runtime, async (tx) => {
      const [row] = await tx.insert(webhookEvents).values(buildInboxRow()).returning();
      if (!row) throw new Error('Fixture insert failed');
      await rejectsStatement(tx, () => tx.update(webhookEvents).set({ payloadHash: 'b'.repeat(64) })
        .where(eq(webhookEvents.id, row.id)), '42501');
      await rejectsStatement(tx, () => tx.delete(webhookEvents).where(eq(webhookEvents.id, row.id)), '42501');
      await rejectsStatement(tx, () => tx.execute(sql`TRUNCATE public.webhook_events`), '42501');
      await rejectsStatement(tx, () => tx.execute(sql`ALTER TABLE public.webhook_events DISABLE TRIGGER ALL`), '42501');
      await rejectsStatement(tx, () => tx.execute(sql`CREATE TABLE public.inbox_forbidden_probe (id integer)`), '42501');
      await rejectsStatement(tx, () => tx.execute(sql`SET ROLE ledgersentinel_migrator`), '42501');
    });
  });

  it('commits one identity under concurrent duplicate inserts (retained synthetic test record)', async () => {
    const eventId = randomUUID();
    const outcomes = await Promise.allSettled([0, 1].map(() =>
      harness.runtime.transaction((tx) => tx.insert(webhookEvents).values(buildInboxRow(eventId)).returning())));
    expect(outcomes.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const failed = outcomes.find((result) => result.status === 'rejected');
    expect(failed?.status === 'rejected' ? postgresCode(failed.reason) : undefined).toBe('23505');
    const rows = await harness.runtime.select().from(webhookEvents)
      .where(eq(webhookEvents.providerEventId, eventId)).limit(2);
    expect(rows).toHaveLength(1);
  });
});
