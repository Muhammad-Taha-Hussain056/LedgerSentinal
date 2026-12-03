import type { SQLWrapper } from 'drizzle-orm';
import { sql } from 'drizzle-orm';

import type { PaginationQuery } from '@project/contracts';

import type { LedgerPage } from '../../ledger/domain/ledger.port';

/** PostgreSQL numeric text -> canonical signed cents, without JS number conversion
 * or imposing an individual payment's magnitude cap on an aggregate balance. */
export function normalizeAggregateBalance(value: string): string {
  const match = /^(-?)([0-9]+)(?:\.([0-9]{1,2}))?$/.exec(value);
  if (!match?.[2]) throw new Error('Invalid ledger numeric projection');
  const cents = (BigInt(match[2]) * 100n + BigInt((match[3] ?? '').padEnd(2, '0'))) * (match[1] === '-' ? -1n : 1n);
  const magnitude = cents < 0n ? -cents : cents;
  return `${cents < 0n ? '-' : ''}${magnitude / 100n}.${(magnitude % 100n).toString().padStart(2, '0')}`;
}
export function paginationOffset(query: PaginationQuery): number {
  const value = BigInt(query.page - 1) * BigInt(query.limit);
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError('Pagination offset exceeds supported range');
  return Number(value);
}
export function ledgerPage<T>(data: T[], query: PaginationQuery, total: number): LedgerPage<T> {
  if (!Number.isSafeInteger(total) || total < 0) throw new RangeError('Ledger count exceeds supported range');
  return { data, meta: { page: query.page, limit: query.limit, total,
    pages: Number((BigInt(total) + BigInt(query.limit) - 1n) / BigInt(query.limit)) } };
}
/** SQL UTC formatting retains PostgreSQL microseconds, including non-UTC sessions. */
export function utcProjection(column: SQLWrapper) {
  return sql<string>`to_char(${column} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;
}
