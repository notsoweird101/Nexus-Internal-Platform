import { test as base, expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

export const test = base.extend<{ browserChecks: void }>({
  browserChecks: [async ({ context, page }, use) => {
    const errors: string[] = [];
    const external = new Set<string>();
    const failures: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
      if (response.status() >= 400) failures.push(`${response.status()} ${new URL(response.url()).pathname}`);
    });
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (['http:', 'https:'].includes(url.protocol) && !['localhost', '127.0.0.1'].includes(url.hostname)) {
        external.add(url.origin);
        return route.abort();
      }
      return route.continue();
    });
    await use();
    expect(errors, 'Uncaught browser errors').toEqual([]);
    expect([...external], 'Sandbox must not contact external/company services').toEqual([]);
    expect(failures, 'Unexpected failed browser requests').toEqual([]);
  }, { auto: true }],
});
export { expect };

export async function login(page: Page, role: 'admin' | 'member' = 'admin') {
  await page.goto('/login');
  await page.getByRole('button', { name: role === 'admin' ? 'Explore as administrator' : 'Explore as team member' }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole('heading', { name: new RegExp(role === 'admin' ? 'Alex Morgan' : 'Sam Rivera') })).toBeVisible();
}

export async function screenshot(page: Page, name: string) {
  const directory = 'artifacts/verification/local';
  await mkdir(directory, { recursive: true });
  await page.screenshot({ path: `${directory}/${name}.png`, fullPage: true, animations: 'disabled' });
}

export async function localFirestore() {
  const { setupLocal } = await import('../../scripts/local-env.mjs');
  Object.assign(process.env, await setupLocal());
  if (process.env.FIREBASE_PROJECT_ID !== 'demo-nexus-local') throw new Error('Emulator-only fixture guard');
  const { initializeApp, deleteApp } = await import('firebase-admin/app');
  const { getFirestore, Timestamp } = await import('firebase-admin/firestore');
  const app = initializeApp({ projectId: 'demo-nexus-local' }, `browser-fixture-${Date.now()}-${Math.random()}`);
  const db = getFirestore(app);
  return { db, Timestamp, close: async () => { await db.terminate(); await deleteApp(app); } };
}
