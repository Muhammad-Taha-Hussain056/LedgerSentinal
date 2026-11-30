'use client';

import { useQuery } from '@tanstack/react-query';

import { Button } from '@project/ui';

import { ProblemError } from '../lib/api/problem';
import { readinessMessages as messages } from '../lib/messages';
import { healthQueryOptions } from '../lib/query/health-query';

export function ServiceReadiness() {
  const query = useQuery(healthQueryOptions());
  const checking = query.isFetching || query.isPending;
  const unavailable = query.isError;
  const title = checking ? messages.checking : unavailable ? messages.unavailable : messages.ready;
  const detail = checking ? messages.checkingDetail : unavailable ? messages.unavailableDetail : messages.readyDetail;
  const reference = query.error instanceof ProblemError ? query.error.problem.correlationId : undefined;
  return <section aria-labelledby="service-readiness" className="service-readiness">
    <h2 id="service-readiness">{messages.heading}</h2>
    <div role="status" aria-live="polite" aria-atomic="true" aria-busy={checking} className="readiness-status">
      <strong>{title}</strong>
      <p>{detail}</p>
      {!checking && unavailable && reference && <p className="reference">{messages.reference(reference)}</p>}
    </div>
    <Button busy={checking} onClick={() => { void query.refetch(); }}>{messages.checkAgain}</Button>
  </section>;
}
