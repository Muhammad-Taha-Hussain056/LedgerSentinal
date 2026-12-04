import { LedgerOperationError } from '../src/ledger/domain/ledger-operation.error';
import { canonicalSettlement } from '../src/database/repositories/settlement-mapping';
import { runFinancialTransaction } from '../src/database/repositories/financial-transaction';

const event = { eventId: 'event', eventType: 'payment.settled', paymentId: 'payment',
  amount: '0.1', currency: 'USD', settledAt: '2026-12-03T00:00:00.123456Z' };
describe('atomic financial transaction boundary', () => {
  it('normalizes exact business evidence without losing microseconds', () => {
    expect(canonicalSettlement(event)).toMatchObject({ amount: '0.10', settledAt: event.settledAt,
      paymentReference: null, payerName: null });
    expect(canonicalSettlement({ ...event, settledAt: '2026-12-03T00:00:00.123456000Z' }).settledAt).toBe(event.settledAt);
  });
  it.each([{ amount: '0.001' }, { amount: '0' }, { currency: 'EUR' },
    { settledAt: '2026-12-03T00:00:00.1234567Z' }])('rejects unrepresentable or invalid settlement %j', (patch) => {
    expect(() => canonicalSettlement({ ...event, ...patch })).toThrow(LedgerOperationError);
  });
  it('retries the whole transaction twice then returns only the successful result', async () => {
    const attempt = jest.fn<Promise<string>, [boolean]>().mockRejectedValueOnce({ cause: { code: '40001' } })
      .mockRejectedValueOnce({ code: '40P01' }).mockResolvedValue('committed');
    await expect(runFinancialTransaction(attempt)).resolves.toBe('committed');
    expect(attempt).toHaveBeenCalledTimes(3);
  });
  it('exhausts exactly three attempts with a safe typed failure', async () => {
    const attempt = jest.fn<Promise<string>, [boolean]>().mockRejectedValue({ code: '40001', message: 'private SQL' });
    await expect(runFinancialTransaction(attempt)).rejects.toMatchObject({ code: 'CONCURRENCY_RETRY_EXHAUSTED', statusCode: 503 });
    expect(attempt).toHaveBeenCalledTimes(3);
  });
  it('recovers only a named identity collision in a new bounded transaction', async () => {
    const attempt = jest.fn<Promise<string>, [boolean]>().mockRejectedValueOnce({ cause: { code: '23505', constraint: 'payment_identity' } })
      .mockResolvedValue('existing');
    await expect(runFinancialTransaction(attempt, ['payment_identity'])).resolves.toBe('existing');
    expect(attempt.mock.calls.map((call) => call[0])).toEqual([false, true]);
  });
  it.each([{ code: '23505', constraint: 'unrelated' }, { code: '23514' }, { code: '42501' }])('does not retry an arbitrary integrity/privilege error %j', async (error) => {
    const attempt = jest.fn<Promise<string>, [boolean]>().mockRejectedValue(error);
    await expect(runFinancialTransaction(attempt, ['payment_identity'])).rejects.toMatchObject({ code: 'LEDGER_INVARIANT_VIOLATION' });
    expect(attempt).toHaveBeenCalledTimes(1);
  });
  it('does not replay an ambiguous connectivity failure and preserves typed domain failures', async () => {
    const connection = jest.fn().mockRejectedValue({ code: 'ECONNRESET', message: 'private connection string' });
    await expect(runFinancialTransaction(connection)).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
    expect(connection).toHaveBeenCalledTimes(1);
    const domain = new LedgerOperationError('PAYMENT_CONTENT_CONFLICT');
    await expect(runFinancialTransaction(() => Promise.reject(domain))).rejects.toBe(domain);
  });
});
