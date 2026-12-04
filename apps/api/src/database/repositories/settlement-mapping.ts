import { settledSimulatorEventSchema } from '@project/contracts';

import { LedgerOperationError } from '../../ledger/domain/ledger-operation.error';

export function canonicalSettlement(value: unknown) {
  const parsed = settledSimulatorEventSchema.safeParse(value);
  if (!parsed.success) throw new LedgerOperationError('INVALID_INPUT');
  const event = parsed.data;
  const instant = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(?::(\d{2})(?:\.([0-9]+))?)?Z$/.exec(event.settledAt);
  if (!instant?.[1] || (instant[3]?.slice(6).replace(/0/g, '') ?? '') !== '') throw new LedgerOperationError('INVALID_INPUT');
  return { eventId: event.eventId, paymentId: event.paymentId, amount: event.amount, currency: event.currency,
    paymentReference: event.paymentReference ?? null, payerName: event.payerName ?? null,
    settledAt: `${instant[1]}:${instant[2] ?? '00'}.${(instant[3] ?? '').slice(0, 6).padEnd(6, '0')}Z` };
}
export type CanonicalSettlement = ReturnType<typeof canonicalSettlement>;
export function sameSettlement(left: Omit<CanonicalSettlement, 'eventId'>, right: Omit<CanonicalSettlement, 'eventId'>): boolean {
  return left.paymentId === right.paymentId && left.amount === right.amount && left.currency === right.currency &&
    left.paymentReference === right.paymentReference && left.payerName === right.payerName && left.settledAt === right.settledAt;
}
