import { drizzle } from 'drizzle-orm/node-postgres';

import { simulatorEventSchema } from '@project/contracts';

import { webhookEvents } from '../src/database/schema';

const payload = simulatorEventSchema.parse({ eventId: "event'; DROP TABLE webhook_events; --",
  eventType: 'payment.settled', paymentId: 'synthetic-payment', amount: '0.10',
  currency: 'USD', settledAt: '2026-12-01T00:00:00.123456Z' });

describe('inbox schema driver boundary (offline)', () => {
  it('parameterizes identity and normalized JSON without changing exact money or timestamp evidence', () => {
    const query = drizzle.mock().insert(webhookEvents).values({ provider: 'simulator',
      providerEventId: payload.eventId, eventType: payload.eventType, payload,
      payloadHash: 'a'.repeat(64) }).toSQL();
    expect(query.sql).not.toContain(payload.eventId);
    expect(query.params).toContain(payload.eventId);
    expect(query.params).toContain(JSON.stringify(payload));
    expect(query.sql).toMatch(/\$[0-9]+/);
  });
  it('retains the full PostgreSQL processing version above JS safe-integer range', () => {
    const version = 9007199254740993n;
    expect(webhookEvents.processingVersion.mapFromDriverValue(version.toString())).toBe(version);
    const query = drizzle.mock().update(webhookEvents).set({ processingVersion: version }).toSQL();
    expect(query.params).toContain(version);
  });
  it('preserves database timestamp text without a Date conversion or millisecond truncation', () => {
    const instant = '2026-12-01 00:00:00.123456+00';
    expect(webhookEvents.createdAt.mapFromDriverValue(instant)).toBe(instant);
    expect(webhookEvents.processedAt.mapFromDriverValue(instant)).toBe(instant);
    const query = drizzle.mock().update(webhookEvents).set({ nextAttemptAt: instant }).toSQL();
    expect(query.params).toContain(instant);
  });
  it('retains bounded unknown event names for later IGNORED handling', () => {
    const event = simulatorEventSchema.parse({ eventId: 'unknown-event', eventType: 'provider.future', paymentId: 'p' });
    const query = drizzle.mock().insert(webhookEvents).values({ provider: 'simulator',
      providerEventId: event.eventId, eventType: event.eventType, payload: event,
      payloadHash: 'b'.repeat(64) }).toSQL();
    expect(query.params).toContain('provider.future');
  });
});
