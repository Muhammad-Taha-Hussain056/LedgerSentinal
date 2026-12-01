import { createHash, randomUUID } from 'node:crypto';

import { simulatorEventSchema } from '@project/contracts';

/** Schema-test fixture hash only; this is not the later canonical acceptance implementation. */
export function buildInboxRow(eventId: string = randomUUID()) {
  const payload = simulatorEventSchema.parse({ eventId, eventType: 'payment.settled',
    paymentId: randomUUID(), amount: '0.10', currency: 'USD', settledAt: '2026-12-01T00:00:00.123456Z' });
  return { provider: 'simulator', providerEventId: eventId, eventType: payload.eventType, payload,
    payloadHash: createHash('sha256').update(JSON.stringify(payload)).digest('hex') };
}
