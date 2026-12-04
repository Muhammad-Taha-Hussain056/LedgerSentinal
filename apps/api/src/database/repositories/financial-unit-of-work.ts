import { Inject, Injectable } from '@nestjs/common';
import { and, eq, or, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

import { centsToMoney, idSchema, moneySchema, moneyToCents, reversalInputSchema } from '@project/contracts';
import type { PostSettledPaymentInput, ReversePaymentInput, LedgerUnitOfWork, LedgerReversalResult } from '../financial-unit-of-work.port';

import { settledPaymentAmounts } from '../../ledger/domain/money';
import { LedgerOperationError } from '../../ledger/domain/ledger-operation.error';
import { DATABASE } from '../database.provider';
import type { DatabaseProvider } from '../database.provider';
import { accounts, journalEntries, postings, webhookEvents } from '../schema';
import { runFinancialTransaction } from './financial-transaction';
import { utcProjection } from './ledger-read-mapping';
import { canonicalSettlement, sameSettlement } from './settlement-mapping';
import type { CanonicalSettlement } from './settlement-mapping';

type Transaction = Parameters<Parameters<NodePgDatabase['transaction']>[0]>[0];
function checkedId(value: unknown): string {
  const id = idSchema.safeParse(value);
  if (!id.success) throw new LedgerOperationError('INVALID_INPUT');
  return id.data;
}

@Injectable()
export class FinancialUnitOfWorkRepository implements LedgerUnitOfWork {
  constructor(@Inject(DATABASE) private readonly database: Pick<DatabaseProvider, 'orm'>) {}

  async postSettledPayment(input: PostSettledPaymentInput) {
    const id = checkedId(input.sourceEventId);
    const supplied = canonicalSettlement(input.event);
    return runFinancialTransaction((recovery) => this.database.orm.transaction(
      (tx) => this.post(tx, id, supplied, recovery), { isolationLevel: 'serializable', accessMode: 'read write' }),
    ['journal_entries_external_payment_unique', 'journal_entries_source_event_unique']);
  }

  private async post(tx: Transaction, id: string, supplied: CanonicalSettlement, recovery: boolean) {
    const [source] = await tx.select().from(webhookEvents).where(eq(webhookEvents.id, id)).limit(1).for('update');
    if (!source) throw new LedgerOperationError('EVENT_NOT_FOUND');
    const accepted = canonicalSettlement(source.payload);
    if (source.provider !== 'simulator' || source.eventType !== 'payment.settled' ||
        source.providerEventId !== accepted.eventId || supplied.eventId !== accepted.eventId || !sameSettlement(accepted, supplied)) {
      throw new LedgerOperationError('PAYMENT_CONTENT_CONFLICT');
    }
    if (source.status !== 'PENDING' && source.status !== 'COMPLETED') throw new LedgerOperationError('EVENT_NOT_PROCESSABLE');
    const existing = await tx.select({ id: journalEntries.id, paymentId: journalEntries.externalPaymentId,
      amount: journalEntries.amount, currency: journalEntries.currency, paymentReference: journalEntries.paymentReference,
      payerName: journalEntries.payerName, settledAt: utcProjection(journalEntries.settledAt) })
      .from(journalEntries).where(and(eq(journalEntries.kind, 'PAYMENT'), or(eq(journalEntries.sourceEventId, id),
        eq(journalEntries.externalPaymentId, accepted.paymentId)))).limit(2);
    if (existing.length > 1) throw new LedgerOperationError('PAYMENT_CONTENT_CONFLICT');
    const previous = existing[0];
    let journalId: string;
    if (previous) {
      if (previous.currency !== 'USD') throw new LedgerOperationError('LEDGER_INVARIANT_VIOLATION');
      if (!sameSettlement({ ...previous, currency: 'USD', paymentId: previous.paymentId ?? '', amount: moneySchema.parse(previous.amount) }, accepted)) {
        throw new LedgerOperationError('PAYMENT_CONTENT_CONFLICT');
      }
      journalId = previous.id;
    } else {
      if (source.status === 'COMPLETED') throw new LedgerOperationError('LEDGER_INVARIANT_VIOLATION');
      if (recovery) throw new LedgerOperationError('DEPENDENCY_UNAVAILABLE');
      const chart = await tx.select({ id: accounts.id, code: accounts.code }).from(accounts).orderBy(accounts.code).limit(3);
      const bank = chart.find((account) => account.code === 'BANK_USD');
      const receipts = chart.find((account) => account.code === 'UNAPPLIED_RECEIPTS_USD');
      if (chart.length !== 2 || !bank || !receipts) throw new LedgerOperationError('LEDGER_NOT_INITIALIZED');
      const [entry] = await tx.insert(journalEntries).values({ kind: 'PAYMENT', sourceEventId: id,
        externalPaymentId: accepted.paymentId, amount: accepted.amount, currency: accepted.currency,
        paymentReference: accepted.paymentReference, payerName: accepted.payerName, settledAt: accepted.settledAt,
        actorId: 'simulator' }).returning({ id: journalEntries.id });
      if (!entry) throw new LedgerOperationError('LEDGER_INVARIANT_VIOLATION');
      journalId = entry.id;
      const amounts = settledPaymentAmounts(accepted.amount, accepted.currency);
      await tx.insert(postings).values([
        { journalEntryId: journalId, accountId: bank.id, amount: amounts.bankDebit },
        { journalEntryId: journalId, accountId: receipts.id, amount: amounts.unappliedReceiptsCredit },
      ]);
    }
    if (source.status === 'PENDING') {
      await tx.update(webhookEvents).set({ status: 'COMPLETED', attemptCount: source.attemptCount + 1,
        processingVersion: source.processingVersion + 1n, processedAt: sql`now()`, updatedAt: sql`now()`,
        lastErrorCode: null }).where(eq(webhookEvents.id, id));
    }
    return { journalEntryId: journalId, created: previous === undefined };
  }

  async reversePayment(input: ReversePaymentInput): Promise<LedgerReversalResult> {
    const id = checkedId(input.originalJournalEntryId);
    const parsed = reversalInputSchema.safeParse({ reason: input.reason });
    if (!parsed.success || input.actor.actorId !== 'demo-operator') throw new LedgerOperationError('INVALID_INPUT');
    return runFinancialTransaction((recovery) => this.database.orm.transaction(
      (tx) => this.reverse(tx, id, parsed.data.reason, input.actor.actorId, recovery),
      { isolationLevel: 'serializable', accessMode: 'read write' }), ['journal_entries_reversal_of_unique']);
  }

  private async reverse(tx: Transaction, id: string, reason: string, actorId: string, recovery: boolean): Promise<LedgerReversalResult> {
    // This is the FIRST lock. No invoice state is read or imported in P1.
    const locked = await tx.execute<{ found: boolean }>(sql`SELECT public.lock_journal_for_reversal(${id}::uuid) AS found`);
    if (!locked.rows[0]?.found) throw new LedgerOperationError('JOURNAL_NOT_FOUND');
    const [original] = await tx.select({ id: journalEntries.id, kind: journalEntries.kind, amount: journalEntries.amount,
      currency: journalEntries.currency, settledAt: utcProjection(journalEntries.settledAt),
      paymentReference: journalEntries.paymentReference, payerName: journalEntries.payerName })
      .from(journalEntries).where(eq(journalEntries.id, id)).limit(1);
    if (!original) throw new LedgerOperationError('JOURNAL_NOT_FOUND');
    if (original.kind !== 'PAYMENT') throw new LedgerOperationError('REVERSAL_NOT_ALLOWED');
    const [existing] = await tx.select({ id: journalEntries.id, reason: journalEntries.reversalReason })
      .from(journalEntries).where(eq(journalEntries.reversalOfId, id)).limit(1);
    if (existing) {
      if (existing.reason !== reason) throw new LedgerOperationError('REVERSAL_CONFLICT');
      return { originalJournalEntryId: id, reversalJournalEntryId: existing.id,
        affectedInvoiceId: null, invoiceStatus: null, created: false };
    }
    if (recovery) throw new LedgerOperationError('DEPENDENCY_UNAVAILABLE');
    const legs = await tx.select({ accountId: postings.accountId, amount: postings.amount }).from(postings)
      .where(eq(postings.journalEntryId, id)).orderBy(postings.accountId).limit(3);
    if (legs.length !== 2) throw new LedgerOperationError('LEDGER_INVARIANT_VIOLATION');
    const [entry] = await tx.insert(journalEntries).values({ kind: 'REVERSAL', reversalOfId: id,
      amount: original.amount, currency: original.currency, settledAt: original.settledAt,
      paymentReference: original.paymentReference, payerName: original.payerName, reversalReason: reason, actorId })
      .returning({ id: journalEntries.id });
    if (!entry) throw new LedgerOperationError('LEDGER_INVARIANT_VIOLATION');
    await tx.insert(postings).values(legs.map((leg) => ({ journalEntryId: entry.id, accountId: leg.accountId,
      amount: centsToMoney(-moneyToCents(leg.amount)) })));
    return { originalJournalEntryId: id, reversalJournalEntryId: entry.id,
      affectedInvoiceId: null, invoiceStatus: null, created: true };
  }
}
