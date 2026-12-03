import { describe, expect, it } from 'vitest';

import { accountViewSchema, journalSummarySchema, postingViewSchema } from './ledger';
import { moneySchema } from './money';

const account = { id: '00000000-0000-4000-8000-000000000001', code: 'BANK_USD',
  name: 'Demo bank', type: 'ASSET', currency: 'USD' };
describe('aggregate account balance output', () => {
  it.each(['19999999999999999.98', '-19999999999999999.98', '0.00'])('accepts exact aggregate %s', (netDebitBalance) => {
    expect(accountViewSchema.safeParse({ ...account, netDebitBalance }).success).toBe(true);
  });
  it.each(['-0.00', '01.00', '1.0', '1.001', 'NaN', '1e20', ' 1.00', '1.00\n', '1.00\r', '1.00\u2028', '1.00\u2029'])('rejects noncanonical aggregate %s', (netDebitBalance) => {
    expect(accountViewSchema.safeParse({ ...account, netDebitBalance }).success).toBe(false);
  });
  it('keeps individual payment/journal magnitude limits unchanged', () => {
    expect(moneySchema.safeParse('19999999999999999.98').success).toBe(false);
    expect(postingViewSchema.safeParse({ id: account.id, accountId: account.id,
      accountCode: 'BANK_USD', amount: '19999999999999999.98' }).success).toBe(false);
    expect(journalSummarySchema.safeParse({ id: account.id, kind: 'PAYMENT',
      amount: '19999999999999999.98', currency: 'USD', paymentReference: null, payerName: null,
      settledAt: '2026-12-03T00:00:00Z', createdAt: '2026-12-03T00:00:00Z',
      reversalOfId: null, reversedById: null }).success).toBe(false);
  });
});
