import { randomUUID } from 'node:crypto';

import { eq, sql } from 'drizzle-orm';

import { accounts, journalEntries, webhookEvents } from '../src/database/schema';
import { buildInboxRow } from './inbox-schema-fixture';
import { createInboxSchemaHarness, rejectsStatement, rollback } from './inbox-schema-harness';

/** Row constraints only, using the migration owner inside rolled-back transactions.
 * No runtime financial writes are granted until LEDGER-01.2/01.3 protections exist. */
describe('reviewed account and journal row constraints in owned PostgreSQL', () => {
  let harness: Awaited<ReturnType<typeof createInboxSchemaHarness>>;
  beforeAll(async () => { harness = await createInboxSchemaHarness(); });
  afterAll(async () => { await harness?.close(); });
  const instant = '2026-12-02 00:00:00.123456+00';
  const bank = { code: 'BANK_USD', name: 'Demo bank', type: 'ASSET' as const };
  const payment = (sourceEventId: string) => ({ kind: 'PAYMENT' as const, sourceEventId,
    externalPaymentId: randomUUID(), amount: '0.10', settledAt: instant, actorId: 'simulator' });
  type Tx = Parameters<Parameters<typeof rollback>[1]>[0];
  async function source(tx: Tx) {
    const [event] = await tx.insert(webhookEvents).values(buildInboxRow()).returning();
    if (!event) throw new Error('Event fixture required');
    return event.id;
  }
  async function original(tx: Tx) {
    const [entry] = await tx.insert(journalEntries).values(payment(await source(tx))).returning();
    if (!entry) throw new Error('Journal fixture required');
    return entry;
  }
  it('stores two permitted account mappings, USD defaults and exact microseconds', async () => {
    await rollback(harness.owner, async (tx) => {
      const rows = await tx.insert(accounts).values([bank,
        { code: 'UNAPPLIED_RECEIPTS_USD', name: 'Unapplied receipts', type: 'LIABILITY' }]).returning();
      expect(rows.map((r) => r.currency)).toEqual(['USD', 'USD']);
      const [entry] = await tx.insert(journalEntries).values({ ...payment(await source(tx)),
        amount: '9999999999999999.99' }).returning();
      expect(entry).toMatchObject({ amount: '9999999999999999.99', currency: 'USD',
        reversalOfId: null });
      expect(typeof entry?.sourceEventId).toBe('string');
      expect(entry?.settledAt).toContain('.123456');
      expect(typeof entry?.createdAt).toBe('string');
    });
  });
  it.each([
    { code: 'OTHER' }, { type: 'LIABILITY' as const }, { currency: 'EUR' }, { name: '' },
    { name: ' padded' }, { name: 'padded\t' }, { createdAt: 'infinity' },
  ])('rejects invalid account fields: %j', async (patch) => {
    await rollback(harness.owner, async (tx) => {
      await rejectsStatement(tx, () => tx.insert(accounts).values({ ...bank, ...patch }), '23514');
    });
  });
  it('rejects duplicate fixed account identities', async () => {
    await rollback(harness.owner, async (tx) => {
      await tx.insert(accounts).values(bank);
      await rejectsStatement(tx, () => tx.insert(accounts).values(bank), '23505');
    });
  });
  it.each(['0', '-0.01', '0.001', '1.230', '10000000000000000', 'NaN', 'Infinity', '-Infinity'])('rejects amount %s without rounding', async (amount) => {
    await rollback(harness.owner, async (tx) => {
      const row = payment(await source(tx));
      await rejectsStatement(tx, () => tx.insert(journalEntries).values({ ...row, amount }), '23514');
    });
  });
  it('accepts one cent and rejects SQL null for required amount', async () => {
    await rollback(harness.owner, async (tx) => {
      const row = payment(await source(tx));
      expect(await tx.insert(journalEntries).values({ ...row, amount: '0.01' }).returning()).toHaveLength(1);
      await rejectsStatement(tx, () => tx.execute(sql`INSERT INTO public.journal_entries
        (kind, source_event_id, external_payment_id, amount, settled_at, actor_id)
        VALUES ('PAYMENT', ${row.sourceEventId}, ${randomUUID()}, NULL, ${instant}, 'simulator')`), '23502');
    });
  });
  it.each([
    { sourceEventId: null }, { externalPaymentId: null }, { externalPaymentId: '' },
    { externalPaymentId: ' padded' }, { reversalOfId: randomUUID() }, { reversalReason: 'reason' },
    { currency: 'EUR' }, { paymentReference: '' }, { paymentReference: '\t' },
    { payerName: ' padded' }, { actorId: 'body-actor' }, { actorId: '' },
    { settledAt: 'infinity' }, { createdAt: '-infinity' },
  ])('rejects invalid PAYMENT fields: %j', async (patch) => {
    await rollback(harness.owner, async (tx) => {
      const row = payment(await source(tx));
      await rejectsStatement(tx, () => tx.insert(journalEntries).values({ ...row, ...patch }), '23514');
    });
  });
  it('rejects missing source-event FK and retains accepted evidence through RESTRICT', async () => {
    await rollback(harness.owner, async (tx) => {
      await rejectsStatement(tx, () => tx.insert(journalEntries).values(payment(randomUUID())), '23503');
      const entry = await original(tx);
      await rejectsStatement(tx, () => tx.delete(webhookEvents).where(eq(webhookEvents.id, entry.sourceEventId ?? '')), '23503');
    });
  });
  it('rejects duplicate source and settlement identities independently; preserves case', async () => {
    await rollback(harness.owner, async (tx) => {
      const row = { ...payment(await source(tx)), externalPaymentId: `${randomUUID()}-Case` };
      await tx.insert(journalEntries).values(row);
      await rejectsStatement(tx, () => tx.insert(journalEntries).values({ ...row, externalPaymentId: randomUUID() }), '23505');
      const nextSource = await source(tx);
      await rejectsStatement(tx, () => tx.insert(journalEntries).values({ ...row, sourceEventId: nextSource }), '23505');
      expect(await tx.insert(journalEntries).values({ ...row, sourceEventId: nextSource,
        externalPaymentId: row.externalPaymentId.toLowerCase() }).returning()).toHaveLength(1);
    });
  });
  it('stores one reversal, permits multiple null source/settlement identities, and restricts original deletion', async () => {
    await rollback(harness.owner, async (tx) => {
      const first = await original(tx);
      const second = await original(tx);
      const reversal = { kind: 'REVERSAL' as const, reversalOfId: first.id, amount: first.amount,
        settledAt: instant, reversalReason: 'Operator correction', actorId: 'demo-operator' };
      await tx.insert(journalEntries).values(reversal);
      await tx.insert(journalEntries).values({ ...reversal, reversalOfId: second.id });
      await rejectsStatement(tx, () => tx.insert(journalEntries).values(reversal), '23505');
      await rejectsStatement(tx, () => tx.delete(journalEntries).where(eq(journalEntries.id, first.id)), '23503');
    });
  });
  it.each([
    { reversalOfId: null }, { reversalReason: null }, { reversalReason: '' }, { reversalReason: ' padded' },
    { sourceEventId: randomUUID() }, { externalPaymentId: 'payment-id' },
  ])('rejects invalid REVERSAL fields: %j', async (patch) => {
    await rollback(harness.owner, async (tx) => {
      const entry = await original(tx);
      await rejectsStatement(tx, () => tx.insert(journalEntries).values({ kind: 'REVERSAL',
        reversalOfId: entry.id, amount: entry.amount, settledAt: instant,
        reversalReason: 'Correction', actorId: 'demo-operator', ...patch }), '23514');
    });
  });
  it('rejects self-reversal and nonexistent reversal targets', async () => {
    await rollback(harness.owner, async (tx) => {
      const id = randomUUID();
      const row = { kind: 'REVERSAL' as const, amount: '0.10', settledAt: instant,
        reversalReason: 'Correction', actorId: 'demo-operator' };
      await rejectsStatement(tx, () => tx.insert(journalEntries).values({ ...row, id, reversalOfId: id }), '23514');
      await rejectsStatement(tx, () => tx.insert(journalEntries).values({ ...row, reversalOfId: randomUUID() }), '23503');
    });
  });
  it('retains unconstrained physical numeric and timestamp precision with owned enum types', async () => {
    const result = await harness.owner.execute<{ attname: string; atttypmod: number }>(sql`
      SELECT attname, atttypmod FROM pg_catalog.pg_attribute
      WHERE attrelid = 'public.journal_entries'::regclass AND attname IN ('amount', 'settled_at', 'created_at')`);
    expect(result.rows).toHaveLength(3);
    for (const row of result.rows) expect(row.atttypmod).toBe(-1);
    const owners = await harness.owner.execute<{ typname: string; owner: string }>(sql`
      SELECT typname, pg_catalog.pg_get_userbyid(typowner) AS owner FROM pg_catalog.pg_type
      WHERE typnamespace = 'public'::regnamespace AND typname IN ('account_type', 'journal_kind')`);
    expect(owners.rows).toHaveLength(2);
    for (const row of owners.rows) expect(row.owner).toBe('ledgersentinel_migrator');
  });
  it('rejects enum values outside the shared contracts', async () => {
    await rollback(harness.owner, async (tx) => {
      await rejectsStatement(tx, () => tx.execute(sql`INSERT INTO public.accounts (code, name, type)
        VALUES ('BANK_USD', 'Demo bank', 'EXPENSE')`), '22P02');
      await rejectsStatement(tx, () => tx.execute(sql`INSERT INTO public.journal_entries
        (kind, amount, settled_at, actor_id) VALUES ('OTHER', '0.01', ${instant}, 'simulator')`), '22P02');
    });
  });
  it.each([
    { externalPaymentId: 'x'.repeat(256) }, { paymentReference: 'x'.repeat(256) },
    { payerName: 'x'.repeat(256) }, { actorId: 'x'.repeat(65) },
  ])('rejects overlong payment evidence: %j', async (patch) => {
    await rollback(harness.owner, async (tx) => {
      const row = payment(await source(tx));
      await rejectsStatement(tx, () => tx.insert(journalEntries).values({ ...row, ...patch }), '22001');
    });
  });
  it('keeps runtime account/journal access read-only until financial protections are installed', async () => {
    await rollback(harness.runtime, async (tx) => {
      const rights = await tx.execute<{ relation: string; can_read: boolean; can_write: boolean }>(sql`
        SELECT relation, has_table_privilege(current_user, relation, 'SELECT') AS can_read,
          (has_table_privilege(current_user, relation, 'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
           OR has_any_column_privilege(current_user, relation, 'INSERT,UPDATE,REFERENCES')) AS can_write
        FROM (VALUES ('public.accounts'), ('public.journal_entries')) AS relations(relation)`);
      expect(rights.rows).toHaveLength(2);
      for (const row of rights.rows) expect(row).toMatchObject({ can_read: true, can_write: false });
      await rejectsStatement(tx, () => tx.insert(accounts).values(bank), '42501');
      await rejectsStatement(tx, () => tx.insert(journalEntries).values(payment(randomUUID())), '42501');
    });
  });
});
