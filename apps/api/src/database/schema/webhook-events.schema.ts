import { sql } from 'drizzle-orm';
import { bigint, check, index, integer, jsonb, pgEnum, pgTable, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';

import { ingestionStatusSchema } from '@project/contracts';
import type { SimulatorEvent } from '@project/contracts';

const [initialStatus, ...otherStatuses] = ingestionStatusSchema.options;
if (initialStatus === undefined) throw new Error('Ingestion status contract must not be empty');
export const ingestionStatus = pgEnum('ingestion_status', [initialStatus, ...otherStatuses]);

/** Infrastructure shape only. Accepted payloads must be normalized/validated before insertion.
 * bigint and string timestamps avoid lossy JavaScript number/Date coercion.
 * The reviewed custom migration owns immutable-content trigger enforcement.
 */
export const webhookEvents = pgTable('webhook_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  provider: varchar('provider', { length: 32 }).notNull(),
  providerEventId: varchar('provider_event_id', { length: 255 }).notNull(),
  eventType: varchar('event_type', { length: 64 }).notNull(),
  payload: jsonb('payload').$type<SimulatorEvent>().notNull(),
  payloadHash: varchar('payload_hash', { length: 64 }).notNull(),
  status: ingestionStatus('status').notNull().default('PENDING'),
  attemptCount: integer('attempt_count').notNull().default(0),
  processingVersion: bigint('processing_version', { mode: 'bigint' }).notNull().default(sql`0`),
  nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
  lastErrorCode: varchar('last_error_code', { length: 64 }),
  processedAt: timestamp('processed_at', { withTimezone: true, mode: 'string' }),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex('webhook_events_provider_event_unique').on(table.provider, table.providerEventId),
  index('webhook_events_due_idx').on(table.status, table.nextAttemptAt, table.createdAt, table.id),
  index('webhook_events_created_idx').on(table.createdAt, table.id),
  check('webhook_events_provider_check', sql`${table.provider} = 'simulator'`),
  check('webhook_events_event_id_check', sql`${table.providerEventId} <> '' AND ${table.providerEventId} !~ '^[[:space:]]|[[:space:]]$'`),
  check('webhook_events_event_type_check', sql`${table.eventType} <> '' AND ${table.eventType} !~ '^[[:space:]]|[[:space:]]$'`),
  check('webhook_events_payload_object_check', sql`jsonb_typeof(${table.payload}) = 'object'`),
  check('webhook_events_payload_hash_check', sql`${table.payloadHash} ~ '^[0-9a-f]{64}$'`),
  check('webhook_events_attempt_count_check', sql`${table.attemptCount} >= 0`),
  check('webhook_events_processing_version_check', sql`${table.processingVersion} >= 0`),
  check('webhook_events_error_code_check', sql`${table.lastErrorCode} IS NULL OR (${table.lastErrorCode} <> '' AND ${table.lastErrorCode} !~ '^[[:space:]]|[[:space:]]$')`),
  check('webhook_events_finite_timestamps_check', sql`isfinite(${table.nextAttemptAt}) AND isfinite(${table.createdAt}) AND isfinite(${table.updatedAt}) AND (${table.processedAt} IS NULL OR isfinite(${table.processedAt}))`),
]);
