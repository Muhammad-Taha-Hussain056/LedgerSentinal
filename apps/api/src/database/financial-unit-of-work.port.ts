import type { ApprovalView, EventOutcome, ReversalResult, SettledSimulatorEvent } from '@project/contracts';

export const FINANCIAL_UNIT_OF_WORK = Symbol('FINANCIAL_UNIT_OF_WORK');

/** Minimal verified actor projection; populated by the SETUP-06.1 auth boundary, never a request body. */
export interface FinancialActor { readonly actorId: string }
export interface PostSettledPaymentInput {
  readonly sourceEventId: string;
  readonly event: SettledSimulatorEvent;
}
export interface PostSettledPaymentResult {
  readonly journalEntryId: string;
  readonly created: boolean;
}
export interface ReversePaymentInput {
  readonly actor: FinancialActor;
  readonly originalJournalEntryId: string;
  readonly reason: string;
}
export interface ApproveMatchInput {
  readonly actor: FinancialActor;
  readonly invoiceId: string;
  readonly journalEntryId: string;
}
export interface ProcessAcceptedEventInput { readonly inboxId: string }

/** Each method owns one complete atomic commit. No transaction handles cross this boundary. */
export interface FinancialUnitOfWork {
  postSettledPayment(input: PostSettledPaymentInput): Promise<PostSettledPaymentResult>;
  reversePayment(input: ReversePaymentInput): Promise<ReversalResult>;
  approveMatch(input: ApproveMatchInput): Promise<ApprovalView>;
  /** Owns inbox outcome and financial writes together, including idempotent recovery. */
  processAcceptedEvent(input: ProcessAcceptedEventInput): Promise<EventOutcome>;
}
