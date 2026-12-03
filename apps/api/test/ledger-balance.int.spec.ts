import { eq, sql } from 'drizzle-orm';

import { postings } from '../src/database/schema';
import { createInboxSchemaHarness, postgresCode, rejectsStatement, rollback } from './inbox-schema-harness';
import { checkLedgerNow, createLedgerAccounts, createPaymentHeader, insertLedgerLegs } from './ledger-invariant-fixture';

describe('deferred journal completeness and exact balance in owned PostgreSQL', () => {
  let harness: Awaited<ReturnType<typeof createInboxSchemaHarness>>;
  beforeAll(async () => { harness = await createInboxSchemaHarness(); });
  afterAll(async () => { await harness?.close(); });

  it.each(['0.01', '0.10', '9999999999999999.99'])('allows deferred construction with exact amount %s', async (amount) => {
    await rollback(harness.owner, async (tx) => {
      const chart = await createLedgerAccounts(tx);
      const { entry } = await createPaymentHeader(tx, amount);
      expect(await tx.select().from(postings).where(eq(postings.journalEntryId, entry.id)).limit(3)).toHaveLength(0);
      await tx.insert(postings).values({ journalEntryId: entry.id, accountId: chart.bank.id, amount });
      await tx.insert(postings).values({ journalEntryId: entry.id, accountId: chart.receipts.id, amount: `-${amount}` });
      await checkLedgerNow(tx);
      expect(await tx.select().from(postings).where(eq(postings.journalEntryId, entry.id)).limit(3)).toHaveLength(2);
    });
  });
  it.each([
    { name: 'empty', legs: [] }, { name: 'one leg', legs: ['0.10'] },
    { name: 'imbalanced', legs: ['0.10', '-0.09'] },
    { name: 'balanced wrong magnitude', legs: ['0.09', '-0.09'] },
    { name: 'swapped account signs', legs: ['-0.10', '0.10'] },
  ])('rejects $name through deferred validation', async ({ legs }) => {
    await rollback(harness.owner, async (tx) => {
      const chart = await createLedgerAccounts(tx);
      const { entry } = await createPaymentHeader(tx);
      if (legs[0]) await tx.insert(postings).values({ journalEntryId: entry.id, accountId: chart.bank.id, amount: legs[0] });
      if (legs[1]) await tx.insert(postings).values({ journalEntryId: entry.id, accountId: chart.receipts.id, amount: legs[1] });
      await rejectsStatement(tx, () => checkLedgerNow(tx), '23514');
    });
  });
  it('independently fires the posting constraint trigger while the header trigger remains deferred', async () => {
    await rollback(harness.owner, async (tx) => {
      const chart = await createLedgerAccounts(tx);
      const { entry } = await createPaymentHeader(tx);
      await tx.insert(postings).values({ journalEntryId: entry.id, accountId: chart.bank.id, amount: '0.10' });
      await rejectsStatement(tx, () => tx.execute(sql`SET CONSTRAINTS public.postings_journal_complete IMMEDIATE`), '23514');
    });
  });
  it('checks every journal, including an empty header beside a valid journal', async () => {
    await rollback(harness.owner, async (tx) => {
      const chart = await createLedgerAccounts(tx);
      const { entry } = await createPaymentHeader(tx);
      await insertLedgerLegs(tx, entry.id, chart, '0.10', '-0.10');
      await createPaymentHeader(tx);
      await rejectsStatement(tx, () => checkLedgerNow(tx), '23514');
    });
  });
  it('rejects incomplete construction immediately when the caller selects IMMEDIATE', async () => {
    await rollback(harness.owner, async (tx) => {
      await createLedgerAccounts(tx);
      await checkLedgerNow(tx);
      await rejectsStatement(tx, () => createPaymentHeader(tx), '23514');
    });
  });
  it('rejects later append and another balanced pair through permanent pair uniqueness', async () => {
    await rollback(harness.owner, async (tx) => {
      const chart = await createLedgerAccounts(tx);
      const { entry } = await createPaymentHeader(tx);
      await insertLedgerLegs(tx, entry.id, chart, '0.10', '-0.10');
      await checkLedgerNow(tx);
      await tx.execute(sql`SET CONSTRAINTS ALL DEFERRED`);
      await rejectsStatement(tx, () => tx.insert(postings).values({ journalEntryId: entry.id,
        accountId: chart.bank.id, amount: '0.01' }), '23505');
      await rejectsStatement(tx, () => insertLedgerLegs(tx, entry.id, chart, '0.01', '-0.01'), '23505');
      await checkLedgerNow(tx);
    });
  });
  it.each([0, 1])('rejects actual COMMIT with %i legs and atomically rolls back fixture records', async (legCount) => {
    const ids: { journal?: string; event?: string; bank?: string; receipts?: string } = {};
    let failure: unknown;
    try {
      await harness.owner.transaction(async (tx) => {
        const chart = await createLedgerAccounts(tx);
        const { entry, event } = await createPaymentHeader(tx);
        Object.assign(ids, { journal: entry.id, event: event.id, bank: chart.bank.id, receipts: chart.receipts.id });
        if (legCount === 1) await tx.insert(postings).values({ journalEntryId: entry.id, accountId: chart.bank.id, amount: '0.10' });
      });
    } catch (error) { failure = error; }
    expect(postgresCode(failure)).toBe('23514');
    if (!ids.journal || !ids.event || !ids.bank || !ids.receipts) throw new Error('Commit probe did not construct fixtures');
    const result = await harness.owner.execute<{ journal_exists: boolean; event_exists: boolean; accounts_exist: boolean; postings_exist: boolean }>(sql`
      SELECT EXISTS (SELECT 1 FROM public.journal_entries WHERE id = ${ids.journal}) AS journal_exists,
      EXISTS (SELECT 1 FROM public.webhook_events WHERE id = ${ids.event}) AS event_exists,
      EXISTS (SELECT 1 FROM public.accounts WHERE id IN (${ids.bank}, ${ids.receipts})) AS accounts_exist,
      EXISTS (SELECT 1 FROM public.postings WHERE journal_entry_id = ${ids.journal}) AS postings_exist`);
    expect(result.rows).toEqual([{ journal_exists: false, event_exists: false, accounts_exist: false, postings_exist: false }]);
  });
  it('installs enabled AFTER INSERT row constraint triggers on both entry points', async () => {
    const result = await harness.owner.execute<{ table_name: string; tgtype: number; tgdeferrable: boolean;
      tginitdeferred: boolean; tgenabled: string; owner: string; prosecdef: boolean; proconfig: string[] }>(sql`
      SELECT c.relname AS table_name, t.tgtype, t.tgdeferrable, t.tginitdeferred, t.tgenabled,
        pg_get_userbyid(p.proowner) AS owner, p.prosecdef, p.proconfig
      FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_proc p ON p.oid = t.tgfoid
      WHERE t.tgname IN ('journal_entries_complete', 'postings_journal_complete') ORDER BY c.relname`);
    expect(result.rows).toHaveLength(2);
    expect(result.rows.map((row) => row.table_name)).toEqual(['journal_entries', 'postings']);
    for (const row of result.rows) expect(row).toMatchObject({ tgtype: 5, tgdeferrable: true,
      tginitdeferred: true, tgenabled: 'O', owner: 'ledgersentinel_migrator', prosecdef: false,
      proconfig: ['search_path=pg_catalog'] });
  });
});
