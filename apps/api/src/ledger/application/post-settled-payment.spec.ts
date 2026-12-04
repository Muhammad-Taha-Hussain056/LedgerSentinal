import { Test } from '@nestjs/testing';

import { moneyToCents } from '@project/contracts';

import { LEDGER_UNIT_OF_WORK } from '../../database/financial-unit-of-work.port';
import type { PostSettledPaymentInput, PostSettledPaymentResult } from '../../database/financial-unit-of-work.port';
import { LedgerOperationError } from '../domain/ledger-operation.error';
import { settledPaymentAmounts } from '../domain/money';
import { PostSettledPayment } from './post-settled-payment';

const sourceEventId = '00000000-0000-4000-8000-000000000001';
const journalEntryId = '00000000-0000-4000-8000-000000000002';
const event = { eventId: 'synthetic-event', eventType: 'payment.settled', paymentId: 'synthetic-payment',
  amount: '0.10', currency: 'USD', settledAt: '2026-12-04T00:00:00.123456Z' };

describe('PostSettledPayment trusted application boundary', () => {
  let useCase: PostSettledPayment;
  let post: jest.Mock<Promise<PostSettledPaymentResult>, [PostSettledPaymentInput]>;
  beforeEach(async () => {
    post = jest.fn<Promise<PostSettledPaymentResult>, [PostSettledPaymentInput]>()
      .mockResolvedValue({ journalEntryId, created: true });
    const module = await Test.createTestingModule({ providers: [PostSettledPayment,
      { provide: LEDGER_UNIT_OF_WORK, useValue: { postSettledPayment: post } }] }).compile();
    useCase = module.get(PostSettledPayment);
  });
  it.each(['0.10', '0.20', '9999999999999999.99'])('keeps exact %s and the fixed equal/opposite USD mapping', async (amount) => {
    const mapped = settledPaymentAmounts(amount, 'USD');
    expect(mapped).toEqual({ bankDebit: amount, unappliedReceiptsCredit: `-${amount}` });
    expect(moneyToCents(mapped.bankDebit) + moneyToCents(mapped.unappliedReceiptsCredit)).toBe(0n);
    await expect(useCase.execute({ sourceEventId, event: { ...event, amount } })).resolves.toEqual({ journalEntryId, created: true });
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith({ sourceEventId, event: { ...event, amount } });
  });
  it('normalizes valid money and representable time without losing the accepted identity', async () => {
    await useCase.execute({ sourceEventId, event: { ...event, amount: '000.1', settledAt: '2026-12-04T00:00:00.123456000Z',
      paymentReference: ' Reference ', payerName: ' Payer ' } });
    expect(post).toHaveBeenCalledWith({ sourceEventId, event: { ...event, amount: '0.10',
      paymentReference: 'Reference', payerName: 'Payer' } });
  });
  it.each(['0.001', '0', '-0.10', 'NaN', 'Infinity', '1e2', ' 0.10', '10000000000000000.00', 0.1])('rejects invalid amount %j before invoking persistence', async (amount) => {
    await expect(useCase.execute({ sourceEventId, event: { ...event, amount } })).rejects.toBeInstanceOf(LedgerOperationError);
    expect(post).not.toHaveBeenCalled();
    expect(() => settledPaymentAmounts(amount, 'USD')).toThrow(LedgerOperationError);
  });
  it.each([
    { ...event, currency: 'EUR' }, { ...event, eventType: 'payment.pending' },
    { ...event, settledAt: '2026-12-04T00:00:00.1234567Z' }, { ...event, settledAt: 'not-a-date' },
    { ...event, unexpected: true },
  ])('rejects invalid or unrepresentable settled evidence %j', async (invalidEvent) => {
    await expect(useCase.execute({ sourceEventId, event: invalidEvent })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    expect(post).not.toHaveBeenCalled();
  });
  it.each([null, {}, { sourceEventId: 'invalid', event }, { sourceEventId, event, postings: [] }])('rejects invalid command shape/identity %j', async (input) => {
    await expect(useCase.execute(input)).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    expect(post).not.toHaveBeenCalled();
  });
  it.each([true, false])('preserves the atomic created=%s result without another attempt', async (created) => {
    const result = { journalEntryId, created };
    post.mockResolvedValue(result);
    await expect(useCase.execute({ sourceEventId, event })).resolves.toBe(result);
    expect(post).toHaveBeenCalledTimes(1);
  });
  it.each(['PAYMENT_CONTENT_CONFLICT', 'DEPENDENCY_UNAVAILABLE'] as const)('preserves typed %s without application retries', async (code) => {
    const error = new LedgerOperationError(code);
    post.mockRejectedValue(error);
    await expect(useCase.execute({ sourceEventId, event })).rejects.toBe(error);
    expect(post).toHaveBeenCalledTimes(1);
  });
});
