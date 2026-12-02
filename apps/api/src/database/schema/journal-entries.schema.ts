import { sql } from 'drizzle-orm';
import { check, index, numeric, pgEnum, pgTable, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';

import { journalKindSchema } from '@project/contracts';

import { webhookEvents } from './webhook-events.schema';

export const journalKind = pgEnum('journal_kind', [journalKindSchema.enum.PAYMENT, journalKindSchema.enum.REVERSAL]);

/** Row constraints only: LEDGER-01.2/01.3 add immutable/deferred aggregate protections.
 * Unconstrained numeric and string timestamps preserve rejection of excess scale
 * and exact database precision. Runtime financial writes remain disabled. */
export const journalEntries = pgTable('journal_entries', {
  id: uuid('id').primaryKey().defaultRandom(),
  kind: journalKind('kind').notNull(),
  sourceEventId: uuid('source_event_id').references(() => webhookEvents.id, { onDelete: 'restrict' }),
  externalPaymentId: varchar('external_payment_id', { length: 255 }),
  reversalOfId: uuid('reversal_of_id').references((): AnyPgColumn => journalEntries.id, { onDelete: 'restrict' }),
  amount: numeric('amount').notNull(),
  currency: varchar('currency', { length: 3 }).notNull().default('USD'),
  paymentReference: varchar('payment_reference', { length: 255 }),
  payerName: varchar('payer_name', { length: 255 }),
  settledAt: timestamp('settled_at', { withTimezone: true, mode: 'string' }).notNull(),
  reversalReason: varchar('reversal_reason', { length: 1000 }),
  actorId: varchar('actor_id', { length: 64 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex('journal_entries_source_event_unique').on(table.sourceEventId).where(sql`${table.sourceEventId} IS NOT NULL`),
  uniqueIndex('journal_entries_external_payment_unique').on(table.externalPaymentId).where(sql`${table.kind} = 'PAYMENT' AND ${table.externalPaymentId} IS NOT NULL`),
  uniqueIndex('journal_entries_reversal_of_unique').on(table.reversalOfId).where(sql`${table.reversalOfId} IS NOT NULL`),
  index('journal_entries_created_idx').on(table.createdAt, table.id),
  index('journal_entries_kind_created_idx').on(table.kind, table.createdAt, table.id),
  index('journal_entries_candidates_idx').on(table.currency, table.amount, table.settledAt, table.id),
  check('journal_entries_kind_fields_check', sql`(${table.kind} = 'PAYMENT' AND ${table.sourceEventId} IS NOT NULL AND ${table.externalPaymentId} IS NOT NULL AND ${table.reversalOfId} IS NULL AND ${table.reversalReason} IS NULL) OR (${table.kind} = 'REVERSAL' AND ${table.sourceEventId} IS NULL AND ${table.externalPaymentId} IS NULL AND ${table.reversalOfId} IS NOT NULL AND ${table.reversalReason} IS NOT NULL)`),
  check('journal_entries_non_self_reversal_check', sql`${table.reversalOfId} IS NULL OR ${table.reversalOfId} <> ${table.id}`),
  check('journal_entries_amount_check', sql`${table.amount}::text NOT IN ('NaN', 'Infinity', '-Infinity') AND ${table.amount} > 0 AND ${table.amount} <= 9999999999999999.99 AND scale(${table.amount}) <= 2`),
  check('journal_entries_currency_check', sql`${table.currency} = 'USD'`),
  check('journal_entries_external_payment_check', sql`${table.externalPaymentId} IS NULL OR (${table.externalPaymentId} <> '' AND ${table.externalPaymentId} !~ '^[[:space:]]|[[:space:]]$')`),
  check('journal_entries_reference_check', sql`${table.paymentReference} IS NULL OR (${table.paymentReference} <> '' AND ${table.paymentReference} !~ '^[[:space:]]|[[:space:]]$')`),
  check('journal_entries_payer_check', sql`${table.payerName} IS NULL OR (${table.payerName} <> '' AND ${table.payerName} !~ '^[[:space:]]|[[:space:]]$')`),
  check('journal_entries_reason_check', sql`${table.reversalReason} IS NULL OR (${table.reversalReason} <> '' AND ${table.reversalReason} !~ '^[[:space:]]|[[:space:]]$')`),
  check('journal_entries_actor_check', sql`${table.actorId} IN ('simulator', 'demo-operator')`),
  check('journal_entries_finite_timestamps_check', sql`isfinite(${table.settledAt}) AND isfinite(${table.createdAt})`),
]);
