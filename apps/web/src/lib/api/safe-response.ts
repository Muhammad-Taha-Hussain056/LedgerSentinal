import { correlationIdSchema } from '@project/contracts';

export function safeCorrelation(value: string | null): string {
  const parsed = correlationIdSchema.safeParse(value);
  return parsed.success ? parsed.data : crypto.randomUUID();
}
export function problemResponse(status: number, code: string, correlationId: string): Response {
  const title = status === 401 ? 'Authentication required' : status === 403 ? 'Access denied' :
    status === 409 ? 'Conflict' : status >= 500 ? 'Service unavailable' : 'Request rejected';
  return Response.json({ type: 'about:blank', title, status, code, correlationId }, { status,
    headers: { 'Content-Type': 'application/problem+json', 'X-Correlation-Id': correlationId, 'Cache-Control': 'no-store' } });
}
