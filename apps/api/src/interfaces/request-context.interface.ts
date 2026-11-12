import type { IncomingMessage } from 'node:http';

/** Populated by the correlation boundary before downstream request handling. */
export interface RequestContext {
  readonly correlationId: string;
}

export interface RequestWithContext extends IncomingMessage {
  context?: RequestContext;
  rawBody?: Buffer;
}
