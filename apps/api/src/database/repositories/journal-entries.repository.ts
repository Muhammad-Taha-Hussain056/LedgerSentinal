import { Inject, Injectable } from '@nestjs/common';
import { count, desc, eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';

import { idSchema, journalDetailSchema, journalQuerySchema, journalSummarySchema, moneySchema } from '@project/contracts';
import type { JournalQuery } from '@project/contracts';

import type { JournalEntriesRepositoryPort } from '../../ledger/domain/ledger.repository.port';
import { DATABASE } from '../database.provider';
import type { DatabaseProvider } from '../database.provider';
import { accounts, journalEntries, postings } from '../schema';
import { ledgerPage, paginationOffset, utcProjection } from './ledger-read-mapping';

const reversal = alias(journalEntries, 'reversal_entry');
const summary = { id: journalEntries.id, kind: journalEntries.kind, amount: journalEntries.amount,
  currency: journalEntries.currency, paymentReference: journalEntries.paymentReference,
  payerName: journalEntries.payerName, settledAt: utcProjection(journalEntries.settledAt),
  createdAt: utcProjection(journalEntries.createdAt), reversalOfId: journalEntries.reversalOfId,
  reversedById: reversal.id };

@Injectable()
export class JournalEntriesRepository implements JournalEntriesRepositoryPort {
  constructor(@Inject(DATABASE) private readonly database: Pick<DatabaseProvider, 'orm'>) {}

  async list(input: JournalQuery) {
    const query = journalQuerySchema.parse(input);
    const offset = paginationOffset(query);
    const filter = query.kind ? eq(journalEntries.kind, query.kind) : undefined;
    return this.database.orm.transaction(async (tx) => {
      const [total] = await tx.select({ value: count() }).from(journalEntries).where(filter);
      if (!total) throw new Error('Missing ledger count projection');
      const rows = await tx.select(summary).from(journalEntries)
        .leftJoin(reversal, eq(reversal.reversalOfId, journalEntries.id)).where(filter)
        .orderBy(desc(journalEntries.createdAt), desc(journalEntries.id)).limit(query.limit).offset(offset);
      return ledgerPage(rows.map((row) => journalSummarySchema.parse({ ...row, amount: moneySchema.parse(row.amount) })), query, total.value);
    }, { isolationLevel: 'repeatable read', accessMode: 'read only' });
  }

  async findDetail(input: string) {
    const id = idSchema.parse(input);
    return this.database.orm.transaction(async (tx) => {
      const [row] = await tx.select({ ...summary, actorId: journalEntries.actorId,
        reversalReason: journalEntries.reversalReason }).from(journalEntries)
        .leftJoin(reversal, eq(reversal.reversalOfId, journalEntries.id))
        .where(eq(journalEntries.id, id)).limit(1);
      if (!row) return null;
      const legs = await tx.select({ id: postings.id, accountId: postings.accountId,
        accountCode: accounts.code, amount: postings.amount }).from(postings)
        .innerJoin(accounts, eq(accounts.id, postings.accountId))
        .where(eq(postings.journalEntryId, id)).orderBy(accounts.code, postings.id).limit(3);
      return journalDetailSchema.parse({ ...row, amount: moneySchema.parse(row.amount),
        postings: legs.map((leg) => ({ ...leg, amount: moneySchema.parse(leg.amount) })) });
    }, { isolationLevel: 'repeatable read', accessMode: 'read only' });
  }
}
