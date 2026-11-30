export const foundationMessages = {
  title: 'LedgerSentinel',
  description: 'A local workspace for inspecting synthetic payments and reviewing invoice matches.',
  environment: 'Local workspace · Synthetic data',
  purpose: 'A clear record of every payment.',
  status: 'Workspace in preparation',
  detail: 'Financial records and review tools will appear here as the workspace is completed.',
} as const;

export const readinessMessages = {
  heading: 'Service readiness', checking: 'Checking services', ready: 'Services ready', unavailable: 'Services unavailable',
  checkingDetail: 'Checking the connection. This may take a few seconds.',
  readyDetail: 'The API and database responded. Financial tools are still in preparation.',
  unavailableDetail: 'The connection could not be verified. Check your local services, then try again.',
  checkAgain: 'Check again', reference: (id: string) => `Reference: ${id}`,
} as const;
export const feedbackMessages = {
  invalidField: 'Check this value.', unexpectedField: 'The request contains an unexpected field.',
} as const;
