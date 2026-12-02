import { drizzle } from 'drizzle-orm/node-postgres';
import { getTableConfig } from 'drizzle-orm/pg-core';

import { accounts } from '../src/database/schema/accounts.schema';
import { journalEntries } from '../src/database/schema/journal-entries.schema';

const instant = '2026-12-02 00:00:00.123456+00';
describe('ledger schema driver boundary (offline)', () => {
  it('keeps maximum USD magnitude as bound text without numeric rounding', () => {
    const amount = '9999999999999999.99';
    expect(journalEntries.amount.getSQLType()).toBe('numeric');
    expect(journalEntries.amount.mapFromDriverValue(amount)).toBe(amount);
    const query = drizzle.mock().insert(journalEntries).values({ kind: 'PAYMENT',
      sourceEventId: '00000000-0000-4000-8000-000000000001', externalPaymentId: "payment'; --",
      amount, settledAt: instant, actorId: 'simulator' }).toSQL();
    expect(query.params).toContain(amount);
    expect(query.params).toContain("payment'; --");
    expect(query.sql).not.toContain("payment'; --");
  });
  it('retains microseconds as strings and omits mutable history timestamps', () => {
    expect(journalEntries.settledAt.mapFromDriverValue(instant)).toBe(instant);
    expect(journalEntries.createdAt.mapFromDriverValue(instant)).toBe(instant);
    expect(accounts.createdAt.mapFromDriverValue(instant)).toBe(instant);
    expect(getTableConfig(journalEntries).columns.map((c) => c.name)).not.toContain('updated_at');
    expect(getTableConfig(accounts).columns.map((c) => c.name)).not.toContain('updated_at');
  });
  it('restricts both journal foreign keys and covers their identities with indexes', () => {
    const config = getTableConfig(journalEntries);
    expect(config.foreignKeys).toHaveLength(2);
    expect(config.foreignKeys.every((fk) => fk.onDelete === 'restrict')).toBe(true);
    expect(config.indexes).toHaveLength(6);
    expect(getTableConfig(accounts).indexes).toHaveLength(2);
  });
});
