import 'server-only';

import { healthResponseSchema, problemSchema } from '@project/contracts';

import { serverEnvironment } from '../env';
import type { AllowedRoute } from './allowed-routes';
import { problemResponse } from './safe-response';

const MAX_RESPONSE_BYTES = 256 * 1024;
const TIMEOUT_MS = 8000;
const SAFE_CODES = new Set(['INVALID_INPUT', 'UNAUTHENTICATED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT',
  'RATE_LIMITED', 'DEPENDENCY_UNAVAILABLE', 'INTERNAL_ERROR', 'CONCURRENCY_RETRY_EXHAUSTED']);
async function readBounded(response: Response): Promise<unknown> {
  if (!response.body) throw new Error('Missing response');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_RESPONSE_BYTES) throw new Error('Response too large');
      chunks.push(value);
    }
  } finally { await reader.cancel(); }
  const combined = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { combined.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder().decode(combined)) as unknown;
}
/** Server-only HTTP adapter. No database/Redis dependency and no browser header forwarding. */
export async function fetchFromApi(route: AllowedRoute, correlationId: string, signal?: AbortSignal): Promise<Response> {
  let env;
  try { env = serverEnvironment(); }
  catch { return problemResponse(503, 'DEPENDENCY_UNAVAILABLE', correlationId); }
  const headers = new Headers({ Accept: 'application/json', 'X-Correlation-Id': correlationId });
  // Health is public. Future protected route variants must explicitly require a server credential.
  let upstream: Response;
  try {
    upstream = await fetch(`${env.apiOrigin}/v1/${route.path}`, { method: route.method, headers,
      cache: 'no-store', redirect: 'manual',
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]) : AbortSignal.timeout(TIMEOUT_MS) });
  } catch { return problemResponse(503, 'DEPENDENCY_UNAVAILABLE', correlationId); }
  try {
    const type = upstream.headers.get('content-type') ?? '';
    if (upstream.status >= 300 && upstream.status < 400) throw new Error('Redirect denied');
    const value = await readBounded(upstream);
    if (upstream.ok) {
      if (upstream.status !== 200 || !type.includes('application/json')) throw new Error('Invalid success');
      const body = healthResponseSchema.parse(value);
      // Rebuild from bounded public fields; upstream credentials and headers never escape.
      return Response.json({ data: body.data, meta: { correlationId } }, { headers: {
        'X-Correlation-Id': correlationId, 'Cache-Control': 'no-store' } });
    }
    if (!type.includes('application/problem+json')) throw new Error('Invalid problem');
    const body = problemSchema.parse(value);
    if (body.status !== upstream.status) throw new Error('Invalid status');
    return problemResponse(body.status, SAFE_CODES.has(body.code) ? body.code : 'UPSTREAM_ERROR', correlationId);
  } catch { return problemResponse(502, 'UPSTREAM_INVALID_RESPONSE', correlationId); }
}
