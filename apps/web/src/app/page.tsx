import { dehydrate, HydrationBoundary } from '@tanstack/react-query';

import { healthResponseSchema } from '@project/contracts';

import { PreparationPage } from '../components/preparation-page';
import { fetchFromApi } from '../lib/api/server-api';
import { createQueryClient } from '../lib/query/query-client';
import { healthQueryOptions } from '../lib/query/health-query';

export const dynamic = 'force-dynamic';
export default async function Page() {
  const client = createQueryClient();
  await client.prefetchQuery({ ...healthQueryOptions(), queryFn: async () => {
    const response = await fetchFromApi({ method: 'GET', path: 'health', credential: false }, crypto.randomUUID());
    if (!response.ok) throw new Error('Readiness unavailable');
    return healthResponseSchema.parse(await response.json());
  } });
  return <HydrationBoundary state={dehydrate(client)}><PreparationPage /></HydrationBoundary>;
}
