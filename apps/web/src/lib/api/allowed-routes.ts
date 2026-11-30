export interface AllowedRoute { readonly method: 'GET'; readonly path: 'health'; readonly credential: false }
/** Add domain routes only alongside their verified API and frontend phase. */
export function allowedRoute(path: readonly string[]): AllowedRoute | undefined {
  return path.length === 1 && path[0] === 'health' ? { method: 'GET', path: 'health', credential: false } : undefined;
}
