import 'server-only';

export interface ServerEnvironment { readonly appOrigin: string; readonly apiOrigin: string; readonly operatorJwt?: string }
export function loopbackOrigin(value: string | undefined): string {
  if (!value) throw new Error('Invalid local server configuration');
  const url = new URL(value);
  if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
    url.username || url.password || url.origin !== value || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Invalid local server configuration');
  }
  return url.origin;
}
export function serverEnvironment(): ServerEnvironment {
  if (process.env.LOCAL_DEMO_MODE !== 'true') throw new Error('Invalid local server configuration');
  const appOrigin = loopbackOrigin(process.env.APP_URL);
  const apiOrigin = loopbackOrigin(process.env.API_URL);
  const token = process.env.OPERATOR_JWT;
  return { appOrigin, apiOrigin, ...(token ? { operatorJwt: token } : {}) };
}
