import { randomUUID } from 'node:crypto';

import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { desc, sql } from 'drizzle-orm';

import { accountViewSchema, journalDetailSchema } from '@project/contracts';

import { DatabaseModule } from '../src/database/database.module';
import { requireTestDatabaseUrl } from '../src/database/database-configuration';
import { AccountsRepository } from '../src/database/repositories/accounts.repository';
import { JournalEntriesRepository } from '../src/database/repositories/journal-entries.repository';
import { ACCOUNTS_REPOSITORY, JOURNAL_ENTRIES_REPOSITORY } from '../src/ledger/domain/ledger.repository.port';
import type { AccountsRepositoryPort, JournalEntriesRepositoryPort } from '../src/ledger/domain/ledger.repository.port';
import { journalEntries } from '../src/database/schema';
import { createInboxSchemaHarness, rollback } from './inbox-schema-harness';
import { checkLedgerNow, createLedgerAccounts, createPaymentHeader, createReversalHeader, insertLedgerLegs } from './ledger-invariant-fixture';

describe('immutable ledger read repositories in owned PostgreSQL', () => {
  let harness: Awaited<ReturnType<typeof createInboxSchemaHarness>>;
  beforeAll(async () => { harness = await createInboxSchemaHarness(); });
  afterAll(async () => { await harness?.close(); });

  it('resolves actual Nest Symbol bindings and reads empty/missing state using the runtime role', async () => {
    const module = await Test.createTestingModule({ imports: [DatabaseModule] }).overrideProvider(ConfigService)
      .useValue(new ConfigService({ DATABASE_URL: requireTestDatabaseUrl(process.env.TEST_DATABASE_URL),
        DATABASE_POOL_MAX: '2', DATABASE_CONNECT_TIMEOUT_MS: '3000', DATABASE_IDLE_TIMEOUT_MS: '1000' })).compile();
    try {
      await module.init();
      const accounts = module.get<AccountsRepositoryPort>(ACCOUNTS_REPOSITORY);
      const journals = module.get<JournalEntriesRepositoryPort>(JOURNAL_ENTRIES_REPOSITORY);
      expect(accounts).toBeInstanceOf(AccountsRepository);
      expect(journals).toBeInstanceOf(JournalEntriesRepository);
      expect(await accounts.list({ page: 1, limit: 20 })).toEqual({ data: [], meta: { page: 1, limit: 20, total: 0, pages: 0 } });
      expect(await journals.list({ page: 5, limit: 2 })).toEqual({ data: [], meta: { page: 5, limit: 2, total: 0, pages: 0 } });
      expect(await journals.findDetail(randomUUID())).toBeNull();
    } finally { await module.close(); }
  });
  it('maps unused accounts to canonical zero without inventing postings', async () => {
    await rollback(harness.owner, async (tx) => {
      await createLedgerAccounts(tx);
      const result = await new AccountsRepository({ orm: tx }).list({ page: 1, limit: 20 });
      expect(result.meta.total).toBe(2);
      expect(result.data.map((account) => account.netDebitBalance)).toEqual(['0.00', '0.00']);
      for (const account of result.data) expect(accountViewSchema.safeParse(account).success).toBe(true);
    });
  });
  it('sums all exact 0.10/0.20 legs independently of account pagination and preserves signed liabilities', async () => {
    await rollback(harness.owner, async (tx) => {
      const chart = await createLedgerAccounts(tx);
      for (const amount of ['0.10', '0.20']) {
        const { entry } = await createPaymentHeader(tx, amount);
        await insertLedgerLegs(tx, entry.id, chart, amount, `-${amount}`);
      }
      await checkLedgerNow(tx);
      const repository = new AccountsRepository({ orm: tx });
      const first = await repository.list({ page: 1, limit: 1 });
      const second = await repository.list({ page: 2, limit: 1 });
      expect(first.meta).toEqual({ page: 1, limit: 1, total: 2, pages: 2 });
      const all = [...first.data, ...second.data];
      expect(all.find((row) => row.code === 'BANK_USD')?.netDebitBalance).toBe('0.30');
      expect(all.find((row) => row.code === 'UNAPPLIED_RECEIPTS_USD')?.netDebitBalance).toBe('-0.30');
      expect((await repository.list({ page: 3, limit: 1 })).data).toEqual([]);
    });
  });
  it('preserves aggregate balances above the individual payment cap', async () => {
    await rollback(harness.owner, async (tx) => {
      const chart = await createLedgerAccounts(tx);
      for (let i = 0; i < 2; i += 1) {
        const { entry } = await createPaymentHeader(tx, '9999999999999999.99');
        await insertLedgerLegs(tx, entry.id, chart, '9999999999999999.99', '-9999999999999999.99');
      }
      await checkLedgerNow(tx);
      const result = await new AccountsRepository({ orm: tx }).list({ page: 1, limit: 20 });
      expect(result.data.find((row) => row.code === 'BANK_USD')?.netDebitBalance).toBe('19999999999999999.98');
      expect(result.data.find((row) => row.code === 'UNAPPLIED_RECEIPTS_USD')?.netDebitBalance).toBe('-19999999999999999.98');
      for (const account of result.data) expect(accountViewSchema.safeParse(account).success).toBe(true);
    });
  });
  it('uses stable timestamp/UUID ordering, consistent kind counts and out-of-range pages', async () => {
    await rollback(harness.owner, async (tx) => {
      const chart = await createLedgerAccounts(tx);
      const { entry: first } = await createPaymentHeader(tx);
      const { entry: second } = await createPaymentHeader(tx);
      await insertLedgerLegs(tx, first.id, chart, '0.10', '-0.10');
      await insertLedgerLegs(tx, second.id, chart, '0.10', '-0.10');
      const reversal = await createReversalHeader(tx, first.id);
      await insertLedgerLegs(tx, reversal.id, chart, '-0.10', '0.10');
      await checkLedgerNow(tx);
      const expected = await tx.select({ id: journalEntries.id }).from(journalEntries)
        .orderBy(desc(journalEntries.createdAt), desc(journalEntries.id)).limit(4);
      const repository = new JournalEntriesRepository({ orm: tx });
      const all = await repository.list({ page: 1, limit: 20 });
      expect(all.data.map((row) => row.id)).toEqual(expected.map((row) => row.id));
      const pages = [];
      for (const page of [1, 2, 3]) pages.push(await repository.list({ page, limit: 1 }));
      expect(pages.flatMap((page) => page.data.map((row) => row.id))).toEqual(all.data.map((row) => row.id));
      expect((await repository.list({ page: 1, limit: 20, kind: 'PAYMENT' })).meta.total).toBe(2);
      const reversals = await repository.list({ page: 1, limit: 20, kind: 'REVERSAL' });
      expect(reversals.meta.total).toBe(1);
      expect(reversals.data[0]?.id).toBe(reversal.id);
      const outside = await repository.list({ page: 9, limit: 2 });
      expect(outside.data).toEqual([]);
      expect(outside.meta).toEqual({ page: 9, limit: 2, total: 3, pages: 2 });
    });
  });
  it('maps original/reversal relationships, exact ordered legs, nullable evidence and microseconds to UTC', async () => {
    await rollback(harness.owner, async (tx) => {
      await tx.execute(sql`SET LOCAL TIME ZONE 'Asia/Karachi'`);
      const chart = await createLedgerAccounts(tx);
      const { entry } = await createPaymentHeader(tx);
      await insertLedgerLegs(tx, entry.id, chart, '0.10', '-0.10');
      const reversal = await createReversalHeader(tx, entry.id);
      await insertLedgerLegs(tx, reversal.id, chart, '-0.10', '0.10');
      await checkLedgerNow(tx);
      const repository = new JournalEntriesRepository({ orm: tx });
      const payment = await repository.findDetail(entry.id);
      const reversed = await repository.findDetail(reversal.id);
      expect(payment).toMatchObject({ amount: '0.10', settledAt: '2026-12-02T00:00:00.123456Z',
        paymentReference: null, payerName: null, reversedById: reversal.id, reversalOfId: null,
        actorId: 'simulator', reversalReason: null });
      expect(payment?.postings.map((row) => [row.accountCode, row.amount])).toEqual([
        ['BANK_USD', '0.10'], ['UNAPPLIED_RECEIPTS_USD', '-0.10']]);
      expect(reversed).toMatchObject({ reversalOfId: entry.id, reversedById: null,
        actorId: 'demo-operator', reversalReason: 'Synthetic correction' });
      expect(reversed?.postings.map((row) => row.amount)).toEqual(['-0.10', '0.10']);
      expect(journalDetailSchema.safeParse(payment).success).toBe(true);
      const balances = await new AccountsRepository({ orm: tx }).list({ page: 1, limit: 20 });
      expect(balances.data.map((row) => row.netDebitBalance)).toEqual(['0.00', '0.00']);
    });
  });
});
