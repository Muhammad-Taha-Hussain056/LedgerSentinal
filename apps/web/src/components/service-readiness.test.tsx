import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ServiceReadiness } from './service-readiness';
import { createQueryClient } from '../lib/query/query-client';
import { queryKeys } from '../lib/query/query-keys';

function renderPanel(ready = false) {
  const client = createQueryClient();
  if (ready) client.setQueryData(queryKeys.health, { data: { status: 'ok' }, meta: { correlationId: 'ready-test' } });
  render(<QueryClientProvider client={client}><ServiceReadiness /></QueryClientProvider>);
  return client;
}
afterEach(() => { vi.unstubAllGlobals(); });
describe('service readiness', () => {
  it('announces checking and prevents duplicate refreshes', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    renderPanel();
    expect(screen.getByRole('status')).toHaveTextContent('Checking services');
    expect(screen.getByRole('button', { name: 'Check again' })).toHaveAttribute('aria-disabled', 'true');
  });
  it('blocks repeated activation while a refresh is pending', async () => {
    const fetcher = vi.fn(() => new Promise(() => {}));
    vi.stubGlobal('fetch', fetcher); renderPanel(true);
    const button = screen.getByRole('button', { name: 'Check again' });
    button.focus(); fireEvent.click(button);
    await waitFor(() => expect(button).toHaveAttribute('aria-disabled', 'true'));
    fireEvent.click(button); fireEvent.click(button);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(button).toHaveFocus();
  });
  it('shows ready without inventing financial availability', () => {
    renderPanel(true);
    expect(screen.getByRole('status')).toHaveTextContent('Services ready');
    expect(screen.getByText(/Financial tools are still in preparation/)).toBeVisible();
  });
  it('replaces ready after a failed refresh, then recovers', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ type: 'about:blank',
      title: 'Private title', detail: 'database password hidden', status: 503,
      code: 'DEPENDENCY_UNAVAILABLE', correlationId: 'safe-reference' }, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ data: { status: 'ok' }, meta: { correlationId: 'recovered' } }));
    vi.stubGlobal('fetch', fetcher); renderPanel(true);
    fireEvent.click(screen.getByRole('button', { name: 'Check again' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Services unavailable'));
    expect(screen.getByText('Reference: safe-reference')).toBeVisible();
    expect(screen.queryByText(/password|Private title/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Check again' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Services ready'));
    expect(fetcher).toHaveBeenCalledWith('/api/v1/health', expect.anything());
  });
});
