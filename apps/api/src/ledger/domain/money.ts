import { centsToMoney, moneyToCents } from '@project/contracts';

import { LedgerOperationError } from './ledger-operation.error';

/** Fixed demo policy: settled USD increases bank and unapplied receipts equally.
 * No floating-point arithmetic or caller-controlled account/posting arrays. */
export function settledPaymentAmounts(value: unknown, currency: unknown) {
  if (currency !== 'USD') throw new LedgerOperationError('INVALID_INPUT');
  try {
    const cents = moneyToCents(value);
    if (cents <= 0n) throw new LedgerOperationError('INVALID_INPUT');
    return { bankDebit: centsToMoney(cents), unappliedReceiptsCredit: centsToMoney(-cents) } as const;
  } catch {
    throw new LedgerOperationError('INVALID_INPUT');
  }
}
