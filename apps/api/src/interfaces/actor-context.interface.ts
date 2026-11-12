import type { RequestWithContext } from './request-context.interface';

/** Server-owned route metadata; client input must never populate this policy. */
export const AUTH_Z_CAPABILITIES = Symbol('AUTH_Z_CAPABILITIES');

export const OPERATOR_CAPABILITIES = Object.freeze([
  'ingestion.read', 'ingestion.retry', 'ledger.read', 'ledger.reverse',
  'invoices.read', 'invoices.import', 'reconciliation.read', 'reconciliation.approve',
] as const);

export type OperatorCapability = typeof OPERATOR_CAPABILITIES[number];

/** Produced only after authentication; this type is not evidence of JWT verification. */
export interface ActorContext {
  readonly actorId: 'demo-operator';
  readonly actorKind: 'operator';
  readonly capabilities: readonly OperatorCapability[];
}

export interface RequestWithActor extends RequestWithContext {
  actor?: ActorContext;
}

export function isOperatorCapability(value: unknown): value is OperatorCapability {
  return OPERATOR_CAPABILITIES.some((allowed) => allowed === value);
}
