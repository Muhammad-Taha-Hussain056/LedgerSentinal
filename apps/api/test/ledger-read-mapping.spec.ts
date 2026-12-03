import { ledgerPage, normalizeAggregateBalance, paginationOffset } from '../src/database/repositories/ledger-read-mapping';

describe('exact ledger read mapping', () => {
  it.each([['0', '0.00'], ['-0.00', '0.00'], ['0.1', '0.10'],
    ['-0.30', '-0.30'], ['19999999999999999.98', '19999999999999999.98']])('maps numeric %s to exact %s', (input, expected) => {
    expect(normalizeAggregateBalance(input)).toBe(expected);
  });
  it.each(['NaN', 'Infinity', '1e2', '0.001', ' 0.10', '1.00\n'])('rejects invalid numeric projection %s', (input) => {
    expect(() => normalizeAggregateBalance(input)).toThrow();
  });
  it('keeps empty/out-of-range metadata and refuses unsafe offsets or counts', () => {
    expect(ledgerPage([], { page: 4, limit: 20 }, 0)).toEqual({ data: [], meta: { page: 4, limit: 20, total: 0, pages: 0 } });
    expect(ledgerPage([], { page: 4, limit: 2 }, 3).meta.pages).toBe(2);
    expect(paginationOffset({ page: 2, limit: 20 })).toBe(20);
    expect(() => paginationOffset({ page: Number.MAX_SAFE_INTEGER, limit: 100 })).toThrow(RangeError);
    expect(() => ledgerPage([], { page: 1, limit: 20 }, Number.MAX_SAFE_INTEGER + 1)).toThrow(RangeError);
  });
});
