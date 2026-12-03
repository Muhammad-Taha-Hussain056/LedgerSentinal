import type { JournalDetail, JournalQuery, JournalSummary, PaginationQuery } from '@project/contracts';

import type { LedgerAccount, LedgerPage } from './ledger.port';

export const ACCOUNTS_REPOSITORY = Symbol('ACCOUNTS_REPOSITORY');
export const JOURNAL_ENTRIES_REPOSITORY = Symbol('JOURNAL_ENTRIES_REPOSITORY');

export interface AccountsRepositoryPort {
  list(query: PaginationQuery): Promise<LedgerPage<LedgerAccount>>;
}
export interface JournalEntriesRepositoryPort {
  list(query: JournalQuery): Promise<LedgerPage<JournalSummary>>;
  findDetail(id: string): Promise<JournalDetail | null>;
}
