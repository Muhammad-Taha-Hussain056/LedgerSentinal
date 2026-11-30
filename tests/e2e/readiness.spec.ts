import { execFileSync } from 'node:child_process';

import { expect, test } from '@playwright/test';

function ownedDatabase(action: 'stop' | 'up') {
  const project = process.env.P0_COMPOSE_PROJECT;
  if (!project || !/^ledgersentinel-p0-[0-9]+$/.test(project)) throw new Error('Owned P0 test stack required');
  const args = ['compose', '--file', 'docker-compose.yml', '--env-file', '.env.example', '-p', project,
    ...(action === 'stop' ? ['stop', 'postgres'] : ['up', '-d', '--wait', 'postgres'])];
  execFileSync('docker', args, { stdio: 'pipe', windowsHide: true, timeout: 60000 });
}

test('real browser BFF API PostgreSQL readiness, outage and recovery', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const status = page.getByRole('status');
  const check = page.getByRole('button', { name: 'Check again' });
  await expect(status).toContainText('Services ready');
  const initialButton = await check.boundingBox();
  await check.focus();
  await expect(check).toBeFocused();
  await page.route('**/api/v1/health', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  const initialRequest = page.waitForResponse((response) => response.url().endsWith('/api/v1/health'));
  await page.keyboard.press('Enter');
  await expect(check).toHaveAttribute('aria-busy', 'true');
  await expect(check).toBeFocused();
  const response = await initialRequest;
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ data: { status: 'ok' } });
  await expect(status).toContainText('Services ready');
  await expect(check).toBeFocused();
  try {
    ownedDatabase('stop');
    const failureRequest = page.waitForResponse((r) => r.url().endsWith('/api/v1/health'));
    await check.click();
    const failure = await failureRequest;
    expect(failure.status()).toBe(503);
    expect(failure.headers()['content-type']).toContain('application/problem+json');
    const body: unknown = await failure.json();
    expect(body).toMatchObject({ status: 503, code: 'DEPENDENCY_UNAVAILABLE' });
    expect(JSON.stringify(body)).not.toMatch(/postgresql|password|ECONN|Bearer|SELECT/);
    await expect(status).toContainText('Services unavailable');
    await expect(status).toContainText('Reference:');
    await expect(check).toBeEnabled();
    const unavailableButton = await check.boundingBox();
    expect(initialButton).not.toBeNull(); expect(unavailableButton).not.toBeNull();
    expect(unavailableButton?.y).toBe(initialButton?.y);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: 'test-results/readiness-unavailable-390.png', fullPage: true });
  } finally { ownedDatabase('up'); }
  await check.click();
  await expect(status).toContainText('Services ready');
  await page.screenshot({ path: 'test-results/readiness-ready-390.png', fullPage: true });
  // Host/origin enforcement is exercised against the actual Next route as well.
  const denied = await page.request.get('/api/v1/health', { headers: { Origin: 'https://example.com' } });
  expect(denied.status()).toBe(403);
  expect((await page.request.get('/api/v1/ledger/accounts')).status()).toBe(404);
});
