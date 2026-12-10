import { test, expect, login, screenshot } from './helpers';

test('mobile-emulated login is usable and clearly labeled as a sandbox', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Explore as administrator' })).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Explore as team member' })).toBeInViewport();
  await screenshot(page, 'login-mobile');
  await login(page, 'member');
  await screenshot(page, 'home-mobile');
  await page.goto('/Users');
  await expect(page.getByRole('heading', { name: 'Access Denied' })).toBeVisible();
});

test('mobile-emulated account menu signs out and removes protected access', async ({ page, context }) => {
  await login(page, 'member');
  await page.getByRole('button', { name: 'User menu', exact: true }).click();
  await page.getByRole('button', { name: 'Logout', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Explore as team member' })).toBeVisible();
  expect((await context.request.get('/api/session')).status()).toBe(401);
  await page.goto('/boards');
  await expect(page).toHaveURL(/\/login$/);
});
