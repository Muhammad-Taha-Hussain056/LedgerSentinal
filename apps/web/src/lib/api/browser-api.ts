import { ProblemError } from './problem';

interface ResponseSchema<T> { parse(value: unknown): T }
export async function browserApi<T>(path: 'health', schema: ResponseSchema<T>, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/v1/${path}`, { headers: { Accept: 'application/json' },
      credentials: 'same-origin', cache: 'no-store', ...(signal ? { signal } : {}) });
  } catch { throw new ProblemError({ type: 'about:blank', title: 'Service unavailable', status: 503,
    code: 'DEPENDENCY_UNAVAILABLE', correlationId: 'unavailable' }); }
  if (!response.ok) throw await ProblemError.fromResponse(response);
  try { return schema.parse(await response.json()); }
  catch { throw new ProblemError({ type: 'about:blank', title: 'Service unavailable', status: 502,
    code: 'UPSTREAM_INVALID_RESPONSE', correlationId: 'unavailable' }); }
}
