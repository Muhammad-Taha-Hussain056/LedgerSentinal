import { randomUUID } from 'node:crypto';

import { eq, sql } from 'drizzle-orm';

import { accounts, journalEntries, postings, webhookEvents } from '../src/database/schema';
import { buildInboxRow } from './inbox-schema-fixture';
import { createInboxSchemaHarness, rejectsStatement, rollback } from './inbox-schema-harness';

describe('reviewed posting constraints and immutable history in owned PostgreSQL', () => {
  let harness: Awaited<ReturnType<typeof createInboxSchemaHarness>>;
  beforeAll(async () => { harness = await createInboxSchemaHarness(); });
  afterAll(async () => { await harness?.close(); });
  type Tx = Parameters<Parameters<typeof rollback>[1]>[0];
  const instant = '2026-12-02 00:00:00.123456+00';
  async function fixture(tx: Tx) {
    const [account] = await tx.insert(accounts).values({ code: 'BANK_USD', name: 'Demo bank', type: 'ASSET' }).returning();
    const [event] = await tx.insert(webhookEvents).values(buildInboxRow()).returning();
    if (!account || !event) throw new Error('Account/event fixtures required');
    const [journal] = await tx.insert(journalEntries).values({ kind: 'PAYMENT', sourceEventId: event.id,
      externalPaymentId: randomUUID(), amount: '0.10', settledAt: instant, actorId: 'simulator' }).returning();
    if (!journal) throw new Error('Journal fixture required');
    return { account, journal, posting: { journalEntryId: journal.id, accountId: account.id, amount: '0.10' } };
  }
  it.each(['0.01', '-0.01', '9999999999999999.99', '-9999999999999999.99'])('preserves exact signed amount %s', async (amount) => {
    await rollback(harness.owner, async (tx) => {
      const { posting } = await fixture(tx);
      const [row] = await tx.insert(postings).values({ ...posting, amount, createdAt: instant }).returning();
      expect(row?.amount).toBe(amount);
      expect(row?.createdAt).toContain('.123456');
    });
  });
  it.each(['0', '-0.00', '0.001', '-1.230', '10000000000000000', '-10000000000000000', 'NaN', 'Infinity', '-Infinity'])('rejects invalid posting amount %s', async (amount) => {
    await rollback(harness.owner, async (tx) => {
      const { posting } = await fixture(tx);
      await rejectsStatement(tx, () => tx.insert(postings).values({ ...posting, amount }), '23514');
    });
  });
  it('rejects NULL amounts, infinite timestamps, missing parents and duplicate entry/account pairs', async () => {
    await rollback(harness.owner, async (tx) => {
      const { posting } = await fixture(tx);
      await rejectsStatement(tx, () => tx.execute(sql`INSERT INTO public.postings (journal_entry_id, account_id, amount)
        VALUES (${posting.journalEntryId}, ${posting.accountId}, NULL)`), '23502');
      await rejectsStatement(tx, () => tx.insert(postings).values({ ...posting, createdAt: 'infinity' }), '23514');
      await rejectsStatement(tx, () => tx.insert(postings).values({ ...posting, accountId: randomUUID() }), '23503');
      await rejectsStatement(tx, () => tx.insert(postings).values({ ...posting, journalEntryId: randomUUID() }), '23503');
      await tx.insert(postings).values(posting);
      await rejectsStatement(tx, () => tx.insert(postings).values(posting), '23505');
      await rejectsStatement(tx, () => tx.delete(accounts).where(eq(accounts.id, posting.accountId)), '23503');
    });
  });
  it('rejects journal and posting UPDATE/DELETE as the owner and preserves original values', async () => {
    await rollback(harness.owner, async (tx) => {
      const { journal, posting } = await fixture(tx);
      const [row] = await tx.insert(postings).values(posting).returning();
      if (!row) throw new Error('Posting fixture required');
      await rejectsStatement(tx, () => tx.update(journalEntries).set({ amount: '0.11' }).where(eq(journalEntries.id, journal.id)), '23514');
      await rejectsStatement(tx, () => tx.update(journalEntries).set({ amount: journal.amount }).where(eq(journalEntries.id, journal.id)), '23514');
      await rejectsStatement(tx, () => tx.delete(journalEntries).where(eq(journalEntries.id, journal.id)), '23514');
      await rejectsStatement(tx, () => tx.update(postings).set({ amount: '-0.10' }).where(eq(postings.id, row.id)), '23514');
      await rejectsStatement(tx, () => tx.update(postings).set({ amount: row.amount }).where(eq(postings.id, row.id)), '23514');
      await rejectsStatement(tx, () => tx.delete(postings).where(eq(postings.id, row.id)), '23514');
      expect(await tx.select().from(journalEntries).where(eq(journalEntries.id, journal.id)).limit(1)).toEqual([journal]);
      expect(await tx.select().from(postings).where(eq(postings.id, row.id)).limit(1)).toEqual([row]);
    });
  });
  it('retains RESTRICT FKs, unconstrained physical numeric and enabled owner invoker triggers', async () => {
    const fks = await harness.owner.execute<{ confdeltype: string }>(sql`
      SELECT confdeltype FROM pg_catalog.pg_constraint WHERE conrelid = 'public.postings'::regclass AND contype = 'f'`);
    expect(fks.rows).toEqual([{ confdeltype: 'r' }, { confdeltype: 'r' }]);
    const columns = await harness.owner.execute<{ atttypmod: number }>(sql`
      SELECT atttypmod FROM pg_catalog.pg_attribute WHERE attrelid = 'public.postings'::regclass
      AND attname IN ('amount', 'created_at')`);
    expect(columns.rows).toEqual([{ atttypmod: -1 }, { atttypmod: -1 }]);
    const triggers = await harness.owner.execute<{ tgname: string; tgenabled: string; owner: string; prosecdef: boolean; proconfig: string[] }>(sql`
      SELECT t.tgname, t.tgenabled, pg_catalog.pg_get_userbyid(p.proowner) AS owner, p.prosecdef, p.proconfig
      FROM pg_catalog.pg_trigger t JOIN pg_catalog.pg_proc p ON p.oid = t.tgfoid
      WHERE t.tgname IN ('journal_entries_immutable', 'postings_immutable') ORDER BY t.tgname`);
    expect(triggers.rows).toHaveLength(2);
    for (const row of triggers.rows) expect(row).toMatchObject({ tgenabled: 'O', owner: 'ledgersentinel_migrator',
      prosecdef: false, proconfig: ['search_path=pg_catalog'] });
  });
  it('proves actual runtime privilege separation before rollback-only denial probes', async () => {
    await rollback(harness.runtime, async (tx) => {
      const rights = await tx.execute<{ relation: string; can_read: boolean; can_write: boolean; owner_member: boolean;
        privileged: boolean; has_memberships: boolean; database_create: boolean; database_temp: boolean; schema_create: boolean }>(sql`
        SELECT relation, has_table_privilege(current_user, relation, 'SELECT') AS can_read,
          (has_table_privilege(current_user, relation, 'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
           OR has_any_column_privilege(current_user, relation, 'INSERT,UPDATE,REFERENCES')) AS can_write,
          pg_has_role(current_user, c.relowner, 'MEMBER') AS owner_member,
          (r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls OR r.rolinherit) AS privileged,
          EXISTS (SELECT 1 FROM pg_auth_members m WHERE m.member = r.oid) AS has_memberships,
          has_database_privilege(current_user, current_database(), 'CREATE') AS database_create,
          has_database_privilege(current_user, current_database(), 'TEMPORARY') AS database_temp,
          has_schema_privilege(current_user, 'public', 'CREATE') AS schema_create
        FROM (VALUES ('public.accounts'), ('public.journal_entries'), ('public.postings')) AS relations(relation)
        JOIN pg_class c ON c.oid = relation::regclass JOIN pg_roles r ON r.rolname = current_user`);
      expect(rights.rows).toHaveLength(3);
      for (const row of rights.rows) expect(row).toMatchObject({ can_read: true, can_write: false, owner_member: false,
        privileged: false, has_memberships: false, database_create: false, database_temp: false, schema_create: false });
      await rejectsStatement(tx, () => tx.insert(accounts).values({ code: 'BANK_USD', name: 'Forbidden', type: 'ASSET' }), '42501');
      await rejectsStatement(tx, () => tx.update(accounts).set({ name: 'Forbidden' }), '42501');
      await rejectsStatement(tx, () => tx.delete(accounts), '42501');
      await rejectsStatement(tx, () => tx.insert(postings).values({ journalEntryId: randomUUID(), accountId: randomUUID(), amount: '0.01' }), '42501');
      await rejectsStatement(tx, () => tx.update(postings).set({ amount: '0.01' }), '42501');
      await rejectsStatement(tx, () => tx.delete(postings), '42501');
      await rejectsStatement(tx, () => tx.update(journalEntries).set({ amount: '0.01' }), '42501');
      await rejectsStatement(tx, () => tx.delete(journalEntries), '42501');
      await rejectsStatement(tx, () => tx.execute(sql`TRUNCATE public.accounts, public.journal_entries, public.postings`), '42501');
      await rejectsStatement(tx, () => tx.execute(sql`ALTER TABLE public.journal_entries DISABLE TRIGGER ALL`), '42501');
      await rejectsStatement(tx, () => tx.execute(sql`ALTER TABLE public.postings DISABLE TRIGGER ALL`), '42501');
      await rejectsStatement(tx, () => tx.execute(sql`CREATE TABLE public.ledger_forbidden_probe (id integer)`), '42501');
      await rejectsStatement(tx, () => tx.execute(sql`SET ROLE ledgersentinel_migrator`), '42501');
    });
  });
});
