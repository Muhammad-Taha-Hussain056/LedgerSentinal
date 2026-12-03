import { createInboxSchemaHarness, rejectsStatement, rollback } from './inbox-schema-harness';
import { checkLedgerNow, createLedgerAccounts, createPaymentHeader, createReversalHeader,
  insertLedgerLegs } from './ledger-invariant-fixture';

describe('deferred exact inverse reversal in owned PostgreSQL', () => {
  let harness: Awaited<ReturnType<typeof createInboxSchemaHarness>>;
  beforeAll(async () => { harness = await createInboxSchemaHarness(); });
  afterAll(async () => { await harness?.close(); });

  it('accepts a complete exact inverse on the same accounts and settlement instant', async () => {
    await rollback(harness.owner, async (tx) => {
      const chart = await createLedgerAccounts(tx);
      const { entry } = await createPaymentHeader(tx);
      await insertLedgerLegs(tx, entry.id, chart, '0.10', '-0.10');
      const reversal = await createReversalHeader(tx, entry.id);
      await insertLedgerLegs(tx, reversal.id, chart, '-0.10', '0.10');
      await checkLedgerNow(tx);
    });
  });
  it.each([
    { name: 'different header magnitude', amount: '0.09', bank: '-0.09', receipts: '0.09' },
    { name: 'wrong posting magnitude', amount: '0.10', bank: '-0.09', receipts: '0.09' },
    { name: 'unreversed account signs', amount: '0.10', bank: '0.10', receipts: '-0.10' },
  ])('rejects $name', async ({ amount, bank, receipts }) => {
    await rollback(harness.owner, async (tx) => {
      const chart = await createLedgerAccounts(tx);
      const { entry } = await createPaymentHeader(tx);
      await insertLedgerLegs(tx, entry.id, chart, '0.10', '-0.10');
      const reversal = await createReversalHeader(tx, entry.id, { amount });
      await insertLedgerLegs(tx, reversal.id, chart, bank, receipts);
      await rejectsStatement(tx, () => checkLedgerNow(tx), '23514');
    });
  });
  it('rejects a microsecond settlement mismatch', async () => {
    await rollback(harness.owner, async (tx) => {
      const chart = await createLedgerAccounts(tx);
      const { entry } = await createPaymentHeader(tx);
      await insertLedgerLegs(tx, entry.id, chart, '0.10', '-0.10');
      const reversal = await createReversalHeader(tx, entry.id, { settledAt: '2026-12-02 00:00:00.123457+00' });
      await insertLedgerLegs(tx, reversal.id, chart, '-0.10', '0.10');
      await rejectsStatement(tx, () => checkLedgerNow(tx), '23514');
    });
  });
  it('rejects reversal-of-reversal even with otherwise valid reversed-direction legs', async () => {
    await rollback(harness.owner, async (tx) => {
      const chart = await createLedgerAccounts(tx);
      const { entry } = await createPaymentHeader(tx);
      await insertLedgerLegs(tx, entry.id, chart, '0.10', '-0.10');
      const first = await createReversalHeader(tx, entry.id);
      await insertLedgerLegs(tx, first.id, chart, '-0.10', '0.10');
      const second = await createReversalHeader(tx, first.id);
      await insertLedgerLegs(tx, second.id, chart, '-0.10', '0.10');
      await rejectsStatement(tx, () => checkLedgerNow(tx), '23514');
    });
  });
  it('does not accept a reversal whose original lacks its required legs', async () => {
    await rollback(harness.owner, async (tx) => {
      const chart = await createLedgerAccounts(tx);
      const { entry } = await createPaymentHeader(tx);
      const reversal = await createReversalHeader(tx, entry.id);
      await insertLedgerLegs(tx, reversal.id, chart, '-0.10', '0.10');
      await rejectsStatement(tx, () => checkLedgerNow(tx), '23514');
    });
  });
  it('keeps single-reversal identity protection immediate and unique', async () => {
    await rollback(harness.owner, async (tx) => {
      const chart = await createLedgerAccounts(tx);
      const { entry } = await createPaymentHeader(tx);
      await insertLedgerLegs(tx, entry.id, chart, '0.10', '-0.10');
      const reversal = await createReversalHeader(tx, entry.id);
      await insertLedgerLegs(tx, reversal.id, chart, '-0.10', '0.10');
      await checkLedgerNow(tx);
      await rejectsStatement(tx, () => createReversalHeader(tx, entry.id), '23505');
    });
  });
});
