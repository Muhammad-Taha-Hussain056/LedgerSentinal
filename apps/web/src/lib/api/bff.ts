import 'server-only';

import { serverEnvironment } from '../env';
import { allowedRoute } from './allowed-routes';
import { fetchFromApi } from './server-api';
import { problemResponse, safeCorrelation } from './safe-response';

export async function handleBff(request: Request, path: readonly string[]): Promise<Response> {
  const correlationId = safeCorrelation(request.headers.get('x-correlation-id'));
  let env;
  try { env = serverEnvironment(); }
  catch { return problemResponse(503, 'DEPENDENCY_UNAVAILABLE', correlationId); }
  const url = new URL(request.url);
  const host = request.headers.get('host');
  const origin = request.headers.get('origin');
  const site = request.headers.get('sec-fetch-site');
  // Next 16 normalizes loopback request URLs to localhost; authority comes from
  // the exact Host and browser Origin, not that internal URL representation.
  if (host !== new URL(env.appOrigin).host ||
    (origin !== null && origin !== env.appOrigin) || (site !== null && !['same-origin', 'none'].includes(site))) {
    return problemResponse(403, 'FORBIDDEN', correlationId);
  }
  const route = allowedRoute(path);
  if (!route) return problemResponse(404, 'NOT_FOUND', correlationId);
  if (request.method !== route.method) return problemResponse(405, 'METHOD_NOT_ALLOWED', correlationId);
  if (url.search || request.body !== null || request.headers.has('content-type') ||
    (request.headers.get('content-length') !== null && request.headers.get('content-length') !== '0')) {
    return problemResponse(400, 'INVALID_INPUT', correlationId);
  }
  return fetchFromApi(route, correlationId, request.signal);
}
