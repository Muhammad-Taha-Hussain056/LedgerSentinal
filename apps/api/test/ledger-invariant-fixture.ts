import { randomUUID } from 'node:crypto';

import { sql } from 'drizzle-orm';

import { accounts, journalEntries, postings, webhookEvents } from '../src/database/schema';
import { buildInboxRow } from './inbox-schema-fixture';
import { rollback } from './inbox-schema-harness';

export type LedgerTestTransaction = Parameters<Parameters<typeof rollback>[1]>[0];
export const settlementInstant = '2026-12-02 00:00:00.123456+00';
export async function createLedgerAccounts(tx: LedgerTestTransaction) {
  const rows = await tx.insert(accounts).values([
    { code: 'BANK_USD', name: 'Demo bank', type: 'ASSET' },
    { code: 'UNAPPLIED_RECEIPTS_USD', name: 'Unapplied receipts', type: 'LIABILITY' },
  ]).returning();
  const bank = rows.find((row) => row.code === 'BANK_USD');
  const receipts = rows.find((row) => row.code === 'UNAPPLIED_RECEIPTS_USD');
  if (!bank || !receipts) throw new Error('Two account fixtures required');
  return { bank, receipts };
}
export async function createPaymentHeader(tx: LedgerTestTransaction, amount = '0.10') {
  const [event] = await tx.insert(webhookEvents).values(buildInboxRow()).returning();
  if (!event) throw new Error('Event fixture required');
  const [entry] = await tx.insert(journalEntries).values({ kind: 'PAYMENT', sourceEventId: event.id,
    externalPaymentId: randomUUID(), amount, settledAt: settlementInstant, actorId: 'simulator' }).returning();
  if (!entry) throw new Error('Journal fixture required');
  return { entry, event };
}
export async function insertLedgerLegs(tx: LedgerTestTransaction, journalId: string,
  chart: Awaited<ReturnType<typeof createLedgerAccounts>>, bankAmount: string, receiptsAmount: string) {
  return tx.insert(postings).values([
    { journalEntryId: journalId, accountId: chart.bank.id, amount: bankAmount },
    { journalEntryId: journalId, accountId: chart.receipts.id, amount: receiptsAmount },
  ]).returning();
}
export async function createReversalHeader(tx: LedgerTestTransaction, targetId: string,
  overrides: Partial<typeof journalEntries.$inferInsert> = {}) {
  const [entry] = await tx.insert(journalEntries).values({ kind: 'REVERSAL', reversalOfId: targetId,
    amount: '0.10', settledAt: settlementInstant, reversalReason: 'Synthetic correction',
    actorId: 'demo-operator', ...overrides }).returning();
  if (!entry) throw new Error('Reversal fixture required');
  return entry;
}
/** Force all pending deferred events against final state, then callers roll back.
 * Successful probes are not reported as committed financial fixtures. */
export async function checkLedgerNow(tx: LedgerTestTransaction) {
  await tx.execute(sql`SET CONSTRAINTS ALL IMMEDIATE`);
}
