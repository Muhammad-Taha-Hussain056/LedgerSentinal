import { sql } from 'drizzle-orm';
import { check, index, pgEnum, pgTable, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';

import { accountTypeSchema } from '@project/contracts';

export const accountType = pgEnum('account_type', [accountTypeSchema.enum.ASSET, accountTypeSchema.enum.LIABILITY]);

/** Fixed account identities. Runtime access remains read-only. */
export const accounts = pgTable('accounts', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: varchar('code', { length: 64 }).notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  type: accountType('type').notNull(),
  currency: varchar('currency', { length: 3 }).notNull().default('USD'),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex('accounts_code_unique').on(table.code),
  index('accounts_created_idx').on(table.createdAt, table.id),
  check('accounts_code_type_check', sql`(${table.code} = 'BANK_USD' AND ${table.type} = 'ASSET') OR (${table.code} = 'UNAPPLIED_RECEIPTS_USD' AND ${table.type} = 'LIABILITY')`),
  check('accounts_name_check', sql`${table.name} <> '' AND ${table.name} !~ '^[[:space:]]|[[:space:]]$'`),
  check('accounts_currency_check', sql`${table.currency} = 'USD'`),
  check('accounts_created_finite_check', sql`isfinite(${table.createdAt})`),
]);
