import { queryOptions } from '@tanstack/react-query';

import { healthResponseSchema } from '@project/contracts';

import { browserApi } from '../api/browser-api';
import { queryKeys } from './query-keys';

export function healthQueryOptions() {
  return queryOptions({ queryKey: queryKeys.health,
    queryFn: ({ signal }) => browserApi('health', healthResponseSchema, signal),
    staleTime: 15000, retry: false, refetchOnWindowFocus: false });
}
