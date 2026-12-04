const failures = {
  INVALID_INPUT: [400, 'Invalid financial input'],
  EVENT_NOT_FOUND: [404, 'Accepted event not found'],
  JOURNAL_NOT_FOUND: [404, 'Journal not found'],
  EVENT_NOT_PROCESSABLE: [409, 'Accepted event cannot be posted in its current state'],
  PAYMENT_CONTENT_CONFLICT: [409, 'Payment evidence conflicts with the recorded settlement'],
  REVERSAL_CONFLICT: [409, 'An existing reversal has a different reason'],
  REVERSAL_NOT_ALLOWED: [409, 'Only an original payment can be reversed'],
  LEDGER_NOT_INITIALIZED: [503, 'The fixed ledger accounts are unavailable'],
  CONCURRENCY_RETRY_EXHAUSTED: [503, 'Financial operation contention; retry the same operation'],
  DEPENDENCY_UNAVAILABLE: [503, 'Financial operation outcome unavailable; retry the same identity'],
  LEDGER_INVARIANT_VIOLATION: [500, 'Financial operation could not be completed'],
} as const;
export type LedgerFailureCode = keyof typeof failures;
/** Domain failure only; HTTP problem mapping belongs to the later application boundary. */
export class LedgerOperationError extends Error {
  readonly statusCode: number;
  constructor(readonly code: LedgerFailureCode) {
    super(failures[code][1]);
    this.name = 'LedgerOperationError';
    this.statusCode = failures[code][0];
  }
}
