import { createHash, randomUUID } from 'node:crypto';

import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { eq, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

import { settledSimulatorEventSchema } from '@project/contracts';
import type { SettledSimulatorEvent } from '@project/contracts';

import { requireTestDatabaseUrl } from '../src/database/database-configuration';
import { DatabaseModule } from '../src/database/database.module';
import { FINANCIAL_UNIT_OF_WORK, LEDGER_UNIT_OF_WORK } from '../src/database/financial-unit-of-work.port';
import type { LedgerUnitOfWork } from '../src/database/financial-unit-of-work.port';
import { PostSettledPayment } from '../src/ledger/application/post-settled-payment';
import { FinancialUnitOfWorkRepository } from '../src/database/repositories/financial-unit-of-work';
import { accounts, journalEntries, postings, webhookEvents } from '../src/database/schema';
import { createInboxSchemaHarness, rejectsStatement, rollback } from './inbox-schema-harness';

/** Run AFTER the rollback-only baseline suite on the fresh reviewed target.
 * Retains valid committed synthetic UOW records. Never deletes/resets financial rows. */
describe('atomic ledger unit of work using actual runtime privileges', () => {
  let harness: Awaited<ReturnType<typeof createInboxSchemaHarness>>;
  let module: Awaited<ReturnType<ReturnType<typeof Test.createTestingModule>['compile']>>;
  let uow: LedgerUnitOfWork;
  const actor = { actorId: 'demo-operator' };
  beforeAll(async () => {
    harness = await createInboxSchemaHarness();
    // Exact test-only initializer, after prior empty-store/rollback cases finish.
    await harness.owner.insert(accounts).values([
      { code: 'BANK_USD', name: 'Demo bank', type: 'ASSET' },
      { code: 'UNAPPLIED_RECEIPTS_USD', name: 'Unapplied receipts', type: 'LIABILITY' },
    ]);
    module = await Test.createTestingModule({ imports: [DatabaseModule], providers: [PostSettledPayment] }).overrideProvider(ConfigService)
      .useValue(new ConfigService({ DATABASE_URL: requireTestDatabaseUrl(process.env.TEST_DATABASE_URL),
        DATABASE_POOL_MAX: '2', DATABASE_CONNECT_TIMEOUT_MS: '3000', DATABASE_IDLE_TIMEOUT_MS: '1000' })).compile();
    await module.init();
    uow = module.get<LedgerUnitOfWork>(LEDGER_UNIT_OF_WORK);
  });
  afterAll(async () => { await module?.close(); await harness?.close(); });
  async function accept(patch: Partial<SettledSimulatorEvent> = {}) {
    const event = settledSimulatorEventSchema.parse({ eventId: randomUUID(), eventType: 'payment.settled',
      paymentId: randomUUID(), amount: '0.10', currency: 'USD', settledAt: '2026-12-03T00:00:00.123456Z', ...patch });
    // Fixture-only hash, not the future producer's canonical acceptance implementation.
    const [row] = await harness.runtime.insert(webhookEvents).values({ provider: 'simulator',
      providerEventId: event.eventId, eventType: event.eventType, payload: event,
      payloadHash: createHash('sha256').update(JSON.stringify(event)).digest('hex') }).returning();
    if (!row) throw new Error('Accepted fixture required');
    return { sourceEventId: row.id, event };
  }
  async function assertPendingWithoutFinancialRows(input: Awaited<ReturnType<typeof accept>>) {
    const [event] = await harness.runtime.select().from(webhookEvents).where(eq(webhookEvents.id, input.sourceEventId)).limit(1);
    expect(event).toMatchObject({ status: 'PENDING', attemptCount: 0, processingVersion: 0n });
    expect(await harness.runtime.select().from(journalEntries).where(eq(journalEntries.externalPaymentId, input.event.paymentId)).limit(2)).toEqual([]);
  }
  it('resolves only the implemented phase capability, not future M2/M3 methods', () => {
    expect(uow).toBeInstanceOf(FinancialUnitOfWorkRepository);
    expect(() => module.get<unknown>(FINANCIAL_UNIT_OF_WORK)).toThrow();
  });
  it('commits payment, exact legs and inbox completion together; identical replay changes nothing', async () => {
    const input = await accept({ amount: '0.1' });
    const first = await uow.postSettledPayment(input);
    expect(first.created).toBe(true);
    const legs = await harness.runtime.select().from(postings).where(eq(postings.journalEntryId, first.journalEntryId)).limit(3);
    expect(legs.map((leg) => leg.amount).sort()).toEqual(['-0.10', '0.10']);
    const [completed] = await harness.runtime.select().from(webhookEvents).where(eq(webhookEvents.id, input.sourceEventId)).limit(1);
    expect(completed).toMatchObject({ status: 'COMPLETED', attemptCount: 1, processingVersion: 1n, lastErrorCode: null });
    expect(completed?.processedAt).not.toBeNull();
    expect(await uow.postSettledPayment(input)).toEqual({ journalEntryId: first.journalEntryId, created: false });
    const [after] = await harness.runtime.select().from(webhookEvents).where(eq(webhookEvents.id, input.sourceEventId)).limit(1);
    expect(after).toEqual(completed);
  });
  it('runs the application use case through real DI and the atomic runtime port', async () => {
    const input = await accept({ amount: '0.20' });
    const application = module.get(PostSettledPayment);
    const created = await application.execute(input);
    expect(created.created).toBe(true);
    const replay = await application.execute(input);
    expect(replay).toEqual({ journalEntryId: created.journalEntryId, created: false });
    const [source] = await harness.runtime.select().from(webhookEvents).where(eq(webhookEvents.id, input.sourceEventId)).limit(1);
    expect(source).toMatchObject({ status: 'COMPLETED', attemptCount: 1, processingVersion: 1n });
    const legs = await harness.runtime.select().from(postings).where(eq(postings.journalEntryId, created.journalEntryId)).limit(3);
    expect(legs.map((leg) => leg.amount).sort()).toEqual(['-0.20', '0.20']);
  });
  it('deduplicates distinct delivery IDs for identical settlement evidence', async () => {
    const input = await accept({ payerName: 'Synthetic payer', paymentReference: 'Reference' });
    const first = await uow.postSettledPayment(input);
    const next = await accept({ ...input.event, eventId: randomUUID() });
    expect(await uow.postSettledPayment(next)).toEqual({ journalEntryId: first.journalEntryId, created: false });
    expect(await harness.runtime.select().from(journalEntries).where(eq(journalEntries.externalPaymentId, input.event.paymentId)).limit(2)).toHaveLength(1);
  });
  it.each([{ amount: '0.11' }, { payerName: 'Other payer' }, { paymentReference: 'Other reference' },
    { settledAt: '2026-12-03T00:00:00.123457Z' }])('rejects changed financial evidence %j', async (patch) => {
    const input = await accept({ payerName: 'Original payer', paymentReference: 'Original reference' });
    await uow.postSettledPayment(input);
    const conflicting = await accept({ ...input.event, eventId: randomUUID(), ...patch });
    await expect(uow.postSettledPayment(conflicting)).rejects.toMatchObject({ code: 'PAYMENT_CONTENT_CONFLICT' });
    const [source] = await harness.runtime.select().from(webhookEvents).where(eq(webhookEvents.id, conflicting.sourceEventId)).limit(1);
    expect(source?.status).toBe('PENDING');
  });
  it('rejects caller/source identity mismatch before posting or completion', async () => {
    const input = await accept();
    await expect(uow.postSettledPayment({ ...input, event: { ...input.event, payerName: 'Caller alteration' } }))
      .rejects.toMatchObject({ code: 'PAYMENT_CONTENT_CONFLICT' });
    await assertPendingWithoutFinancialRows(input);
  });
  it('converges two real concurrent deliveries on one payment and completes both inbox rows', async () => {
    const first = await accept();
    const second = await accept({ ...first.event, eventId: randomUUID() });
    const results = await Promise.all([uow.postSettledPayment(first), uow.postSettledPayment(second)]);
    expect(new Set(results.map((result) => result.journalEntryId)).size).toBe(1);
    expect(results.filter((result) => result.created)).toHaveLength(1);
    for (const input of [first, second]) {
      const [source] = await harness.runtime.select().from(webhookEvents).where(eq(webhookEvents.id, input.sourceEventId)).limit(1);
      expect(source).toMatchObject({ status: 'COMPLETED', attemptCount: 1, processingVersion: 1n });
    }
  });
  it('converges concurrent reversals, retains original evidence, and rejects changed reason/reversal target', async () => {
    const input = await accept();
    const payment = await uow.postSettledPayment(input);
    const [before] = await harness.runtime.select().from(journalEntries).where(eq(journalEntries.id, payment.journalEntryId)).limit(1);
    const command = { actor, originalJournalEntryId: payment.journalEntryId, reason: ' Synthetic correction ' };
    const results = await Promise.all([uow.reversePayment(command), uow.reversePayment(command)]);
    expect(new Set(results.map((result) => result.reversalJournalEntryId)).size).toBe(1);
    expect(results.filter((result) => result.created)).toHaveLength(1);
    expect(results[0]).toMatchObject({ affectedInvoiceId: null, invoiceStatus: null });
    await expect(uow.reversePayment({ ...command, reason: 'Changed reason' })).rejects.toMatchObject({ code: 'REVERSAL_CONFLICT' });
    const reversalId = results[0]?.reversalJournalEntryId;
    if (!reversalId) throw new Error('Reversal fixture required');
    await expect(uow.reversePayment({ ...command, originalJournalEntryId: reversalId })).rejects.toMatchObject({ code: 'REVERSAL_NOT_ALLOWED' });
    const [after] = await harness.runtime.select().from(journalEntries).where(eq(journalEntries.id, payment.journalEntryId)).limit(1);
    expect(after).toEqual(before);
  });
  it('uses the narrowly privileged lock helper without journal UPDATE rights', async () => {
    const input = await accept();
    const payment = await uow.postSettledPayment(input);
    await rollback(harness.runtime, async (tx) => {
      const acl = await tx.execute<{ insert_allowed: boolean; update_allowed: boolean; definer: boolean;
        owner: string; proconfig: string[]; public_execute: boolean }>(sql`
        SELECT has_table_privilege(current_user, 'public.journal_entries', 'INSERT') AS insert_allowed,
          has_any_column_privilege(current_user, 'public.journal_entries', 'UPDATE') AS update_allowed,
          p.prosecdef AS definer, pg_get_userbyid(p.proowner) AS owner, p.proconfig,
          EXISTS (SELECT 1 FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
            WHERE a.grantee = 0 AND a.privilege_type = 'EXECUTE') AS public_execute
        FROM pg_proc p WHERE p.oid = 'public.lock_journal_for_reversal(uuid)'::regprocedure`);
      expect(acl.rows).toEqual([{ insert_allowed: true, update_allowed: false, definer: true,
        owner: 'ledgersentinel_migrator', proconfig: ['search_path=pg_catalog'], public_execute: false }]);
      await rejectsStatement(tx, () => tx.execute(sql`SELECT id FROM public.journal_entries WHERE id = ${payment.journalEntryId} FOR UPDATE`), '42501');
      const locked = await tx.execute<{ found: boolean }>(sql`SELECT public.lock_journal_for_reversal(${payment.journalEntryId}::uuid) AS found`);
      expect(locked.rows).toEqual([{ found: true }]);
    });
  });
  type Tx = Parameters<Parameters<NodePgDatabase['transaction']>[0]>[0];
  function injectAfterWork(fault: (tx: Tx, attempt: number) => Promise<unknown>) {
    const original = harness.runtime.transaction.bind(harness.runtime);
    let attempts = 0;
    const replacement: NodePgDatabase['transaction'] = async <T>(work: (tx: Tx) => Promise<T>, config?: Parameters<NodePgDatabase['transaction']>[1]) =>
      original(async (tx) => { attempts += 1; const result = await work(tx); await fault(tx, attempts); return result; }, config);
    const spy = jest.spyOn(harness.runtime, 'transaction').mockImplementation(replacement);
    return { spy, attempts: () => attempts };
  }
  const retryableFault = (tx: Tx) => tx.execute(sql`DO $fault$ BEGIN
    RAISE EXCEPTION USING ERRCODE = '40001', MESSAGE = 'Synthetic serialization fault'; END $fault$`);
  it('retries two real transactions after their writes and commits one complete outcome', async () => {
    const input = await accept();
    const injected = injectAfterWork(async (tx, attempt) => { if (attempt <= 2) await retryableFault(tx); });
    try {
      // Use the exact injected runtime ORM; production implementation has no test hooks.
      const result = await new FinancialUnitOfWorkRepository({ orm: harness.runtime }).postSettledPayment(input);
      expect(result.created).toBe(true);
      expect(injected.attempts()).toBe(3);
      expect(await harness.runtime.select().from(journalEntries).where(eq(journalEntries.externalPaymentId, input.event.paymentId)).limit(2)).toHaveLength(1);
    } finally { injected.spy.mockRestore(); }
  });
  it('exhausts three actual rollbacks and leaves accepted work pending with no partial journal', async () => {
    const input = await accept();
    const injected = injectAfterWork(retryableFault);
    try {
      await expect(new FinancialUnitOfWorkRepository({ orm: harness.runtime }).postSettledPayment(input))
        .rejects.toMatchObject({ code: 'CONCURRENCY_RETRY_EXHAUSTED' });
      expect(injected.attempts()).toBe(3);
      await assertPendingWithoutFinancialRows(input);
    } finally { injected.spy.mockRestore(); }
  });
  it('handles a deferred COMMIT failure outside the callback without persisting either financial write', async () => {
    const input = await accept();
    const extra = await accept();
    const injected = injectAfterWork(async (tx) => {
      await tx.insert(journalEntries).values({ kind: 'PAYMENT', sourceEventId: extra.sourceEventId,
        externalPaymentId: extra.event.paymentId, amount: '0.10', settledAt: extra.event.settledAt, actorId: 'simulator' });
    });
    try {
      await expect(new FinancialUnitOfWorkRepository({ orm: harness.runtime }).postSettledPayment(input))
        .rejects.toMatchObject({ code: 'LEDGER_INVARIANT_VIOLATION' });
      expect(injected.attempts()).toBe(1);
      await assertPendingWithoutFinancialRows(input);
      await assertPendingWithoutFinancialRows(extra);
    } finally { injected.spy.mockRestore(); }
  });
});
