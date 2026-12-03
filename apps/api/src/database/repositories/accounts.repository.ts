import { Inject, Injectable } from '@nestjs/common';
import { count, desc, eq, sql } from 'drizzle-orm';

import { accountViewSchema, paginationQuerySchema } from '@project/contracts';
import type { PaginationQuery } from '@project/contracts';

import type { AccountsRepositoryPort } from '../../ledger/domain/ledger.repository.port';
import { DATABASE } from '../database.provider';
import type { DatabaseProvider } from '../database.provider';
import { accounts, postings } from '../schema';
import { ledgerPage, normalizeAggregateBalance, paginationOffset } from './ledger-read-mapping';

@Injectable()
export class AccountsRepository implements AccountsRepositoryPort {
  constructor(@Inject(DATABASE) private readonly database: Pick<DatabaseProvider, 'orm'>) {}

  async list(input: PaginationQuery) {
    const query = paginationQuerySchema.parse(input);
    const offset = paginationOffset(query);
    return this.database.orm.transaction(async (tx) => {
      const balances = tx.select({ accountId: postings.accountId,
        amount: sql<string>`sum(${postings.amount})::text`.as('balance') })
        .from(postings).groupBy(postings.accountId).as('balances');
      const [total] = await tx.select({ value: count() }).from(accounts);
      if (!total) throw new Error('Missing ledger count projection');
      const rows = await tx.select({ id: accounts.id, code: accounts.code, name: accounts.name,
        type: accounts.type, currency: accounts.currency,
        balance: sql<string>`coalesce(${balances.amount}, '0')` })
        .from(accounts).leftJoin(balances, eq(balances.accountId, accounts.id))
        .orderBy(desc(accounts.createdAt), desc(accounts.id)).limit(query.limit).offset(offset);
      return ledgerPage(rows.map((row) => {
        if (row.currency !== 'USD') throw new Error('Invalid ledger currency projection');
        return accountViewSchema.parse({ id: row.id, code: row.code, name: row.name,
          type: row.type, currency: row.currency,
          netDebitBalance: normalizeAggregateBalance(row.balance) });
      }), query, total.value);
    }, { isolationLevel: 'repeatable read', accessMode: 'read only' });
  }
}
