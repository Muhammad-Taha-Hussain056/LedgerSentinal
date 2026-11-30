import { QueryClient } from '@tanstack/react-query';

/** Call for every server request; never keep financial data in a process singleton. */
export function createQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { staleTime: 15000, retry: false }, mutations: { retry: false } } });
}
