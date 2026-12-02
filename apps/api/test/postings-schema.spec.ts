import { drizzle } from 'drizzle-orm/node-postgres';
import { getTableConfig } from 'drizzle-orm/pg-core';

import { postings } from '../src/database/schema/postings.schema';

describe('postings schema driver boundary (offline)', () => {
  it('binds signed exact money strings with no numeric typmod', () => {
    const amount = '-9999999999999999.99';
    const query = drizzle.mock().insert(postings).values({
      journalEntryId: '00000000-0000-4000-8000-000000000001',
      accountId: '00000000-0000-4000-8000-000000000002', amount }).toSQL();
    expect(postings.amount.getSQLType()).toBe('numeric');
    expect(postings.amount.mapFromDriverValue(amount)).toBe(amount);
    expect(query.params).toContain(amount);
    expect(query.sql).not.toContain(amount);
  });
  it('preserves timestamp microseconds and restricts both indexed relationships', () => {
    const instant = '2026-12-02 00:00:00.123456+00';
    expect(postings.createdAt.mapFromDriverValue(instant)).toBe(instant);
    const config = getTableConfig(postings);
    expect(config.columns.map((c) => c.name)).toEqual(['id', 'journal_entry_id', 'account_id', 'amount', 'created_at']);
    expect(config.foreignKeys).toHaveLength(2);
    expect(config.foreignKeys.every((fk) => fk.onDelete === 'restrict')).toBe(true);
    expect(config.indexes).toHaveLength(3);
  });
});
