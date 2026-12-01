import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.NEXUS_TEST_ORIGIN || 'http://127.0.0.1:3012';
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(baseURL)) {
  throw new Error('Nexus browser tests may run only against a loopback sandbox.');
}
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 90000,
  expect: { timeout: 20000 },
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL, trace: 'retain-on-failure', screenshot: 'only-on-failure', actionTimeout: 20000 },
  projects: [
    { name: 'desktop-chromium', testMatch: '**/desktop.spec.ts', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 960 } } },
    { name: 'mobile-chromium', testMatch: '**/mobile.spec.ts', use: { ...devices['Pixel 7'] } },
  ],
});
