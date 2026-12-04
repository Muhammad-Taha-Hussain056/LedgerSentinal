import { Inject, Injectable } from '@nestjs/common';

import { idSchema } from '@project/contracts';
import type { SettledSimulatorEvent } from '@project/contracts';

import { LEDGER_UNIT_OF_WORK } from '../../database/financial-unit-of-work.port';
import type { LedgerUnitOfWork, PostSettledPaymentResult } from '../../database/financial-unit-of-work.port';
import { LedgerOperationError } from '../domain/ledger-operation.error';
import { settledPaymentAmounts } from '../domain/money';
import { canonicalSettlement } from '../domain/settlement';

/** Trusted accepted-event application operation, not a public payment endpoint.
 * Authoritative inbox evidence/transactions/recovery remain owned by the port. */
@Injectable()
export class PostSettledPayment {
  constructor(@Inject(LEDGER_UNIT_OF_WORK) private readonly ledger: Pick<LedgerUnitOfWork, 'postSettledPayment'>) {}

  async execute(input: unknown): Promise<PostSettledPaymentResult> {
    if (typeof input !== 'object' || input === null || Array.isArray(input) ||
        !Object.hasOwn(input, 'sourceEventId') || !Object.hasOwn(input, 'event') ||
        !('sourceEventId' in input) || !('event' in input) ||
        Object.keys(input).some((key) => key !== 'sourceEventId' && key !== 'event')) {
      throw new LedgerOperationError('INVALID_INPUT');
    }
    const source = idSchema.safeParse(input.sourceEventId);
    if (!source.success) throw new LedgerOperationError('INVALID_INPUT');
    const normalized = canonicalSettlement(input.event);
    const amounts = settledPaymentAmounts(normalized.amount, normalized.currency);
    const event: SettledSimulatorEvent = { eventId: normalized.eventId, eventType: 'payment.settled',
      paymentId: normalized.paymentId, amount: amounts.bankDebit, currency: normalized.currency,
      settledAt: normalized.settledAt,
      ...(normalized.paymentReference === null ? {} : { paymentReference: normalized.paymentReference }),
      ...(normalized.payerName === null ? {} : { payerName: normalized.payerName }) };
    return this.ledger.postSettledPayment({ sourceEventId: source.data, event });
  }
}
