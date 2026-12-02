import { sql } from 'drizzle-orm';
import { check, index, numeric, pgTable, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

import { accounts } from './accounts.schema';
import { journalEntries } from './journal-entries.schema';

/** Signed debit/credit evidence. Custom migrations enforce immutable history;
 * LEDGER-01.3 adds deferred completeness before runtime financial writes. */
export const postings = pgTable('postings', {
  id: uuid('id').primaryKey().defaultRandom(),
  journalEntryId: uuid('journal_entry_id').notNull().references(() => journalEntries.id, { onDelete: 'restrict' }),
  accountId: uuid('account_id').notNull().references(() => accounts.id, { onDelete: 'restrict' }),
  amount: numeric('amount').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex('postings_journal_account_unique').on(table.journalEntryId, table.accountId),
  index('postings_account_created_idx').on(table.accountId, table.createdAt, table.id),
  index('postings_created_idx').on(table.createdAt, table.id),
  check('postings_amount_check', sql`${table.amount}::text NOT IN ('NaN', 'Infinity', '-Infinity') AND ${table.amount} <> 0 AND abs(${table.amount}) <= 9999999999999999.99 AND scale(${table.amount}) <= 2`),
  check('postings_created_finite_check', sql`isfinite(${table.createdAt})`),
]);
