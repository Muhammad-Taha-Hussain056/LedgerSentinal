// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
import { handleBff } from './bff';
import { NextRequest } from 'next/server';

const origin = 'http://127.0.0.1:3100';
const secret = 'server-held-token';
const correlation = 'bff-test';
const ready = { data: { status: 'ok' }, meta: { correlationId: correlation } };
function request(path = 'health', init: RequestInit = {}) {
  return new Request(`${origin}/api/v1/${path}`, { ...init, headers: {
    host: '127.0.0.1:3100', 'x-correlation-id': correlation, ...init.headers,
  } });
}
describe('allowlisted local BFF', () => {
  const upstream = vi.fn<typeof fetch>();
  beforeEach(() => {
    vi.stubEnv('LOCAL_DEMO_MODE', 'true'); vi.stubEnv('APP_URL', origin);
    vi.stubEnv('API_URL', 'http://127.0.0.1:3101'); vi.stubEnv('OPERATOR_JWT', secret);
    vi.stubGlobal('fetch', upstream);
    upstream.mockResolvedValue(Response.json(ready, { headers: {
      'x-correlation-id': correlation, 'set-cookie': `credential=${secret}`, 'x-internal-token': secret,
    } }));
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetAllMocks(); });
  it('proxies only health with filtered request and response headers', async () => {
    const response = await handleBff(request('health', { headers: {
      authorization: 'Bearer browser-token', cookie: 'secret=cookie', 'x-forwarded-host': 'evil.test',
    } }), ['health']);
    expect(response.status).toBe(200); expect(await response.json()).toEqual(ready);
    const [url, options] = upstream.mock.calls[0]!;
    expect(url).toBe('http://127.0.0.1:3101/v1/health');
    const headers = new Headers(options?.headers);
    expect(headers.get('authorization')).toBeNull(); expect(headers.get('cookie')).toBeNull();
    expect(headers.get('x-forwarded-host')).toBeNull();
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(response.headers.get('x-internal-token')).toBeNull();
    expect(options).toMatchObject({ cache: 'no-store', redirect: 'manual' });
  });
  it.each([['ledger'], ['webhooks', 'simulator'], ['..', 'health'], ['health%2f'], ['https:', 'evil.test']])(
    'denies unavailable or unsafe route %j', async (...path) => {
      expect((await handleBff(request(), path)).status).toBe(404); expect(upstream).not.toHaveBeenCalled();
    });
  it.each(['POST', 'PUT', 'DELETE', 'PATCH'])('denies unsupported %s', async (method) => {
    expect((await handleBff(request('health', { method }), ['health'])).status).toBe(405);
    expect(upstream).not.toHaveBeenCalled();
  });
  it.each([
    { host: 'evil.test' }, { origin: 'https://evil.test' }, { 'sec-fetch-site': 'cross-site' },
    { 'content-type': 'text/plain' },
  ])('rejects untrusted request boundary %j', async (headers) => {
    expect((await handleBff(request('health', { headers }), ['health'])).status).toBeGreaterThanOrEqual(400);
    expect(upstream).not.toHaveBeenCalled();
  });
  it('rejects unexpected query parameters', async () => {
    expect((await handleBff(request('health?token=hidden'), ['health'])).status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
  });
  it.each([409, 503])('preserves safe upstream status %s and correlation', async (status) => {
    upstream.mockResolvedValueOnce(Response.json({ type: 'about:blank', title: 'Upstream', status,
      code: status === 409 ? 'CONFLICT' : 'DEPENDENCY_UNAVAILABLE', correlationId: correlation,
      detail: `Do not expose ${secret}`, instance: '/v1/health' }, { status,
      headers: { 'content-type': 'application/problem+json', 'x-correlation-id': correlation } }));
    const response = await handleBff(request(), ['health']);
    expect(response.status).toBe(status); expect(response.headers.get('x-correlation-id')).toBe(correlation);
    expect(await response.text()).not.toContain(secret);
  });
  it('accepts Next internal URL normalization only with the exact trusted Host', async () => {
    const internal = new NextRequest('http://127.0.0.1:3100/api/v1/health', { headers: {
      host: '127.0.0.1:3100', 'sec-fetch-site': 'same-origin', 'x-correlation-id': correlation,
    } });
    expect((await handleBff(internal, ['health'])).status).toBe(200);
  });
  it('fails closed outside demo mode', async () => {
    vi.stubEnv('LOCAL_DEMO_MODE', 'false');
    expect((await handleBff(request(), ['health'])).status).toBe(503); expect(upstream).not.toHaveBeenCalled();
  });
  it('rejects public upstream configuration', async () => {
    vi.stubEnv('API_URL', 'https://example.com');
    expect((await handleBff(request(), ['health'])).status).toBe(503); expect(upstream).not.toHaveBeenCalled();
  });
  it('maps network/timeout to safe 503', async () => {
    upstream.mockRejectedValueOnce(new Error(`Network ${secret}`));
    const response = await handleBff(request(), ['health']); expect(response.status).toBe(503);
    expect(await response.text()).not.toContain(secret);
  });
  it.each([Response.json({ token: secret }), new Response('redirect', { status: 302 }),
    new Response('x'.repeat(270000), { headers: { 'content-type': 'application/json' } })])(
    'rejects malformed, redirected, or oversized upstream output %#', async (response) => {
      upstream.mockResolvedValueOnce(response);
      expect((await handleBff(request(), ['health'])).status).toBe(502);
    });
});
