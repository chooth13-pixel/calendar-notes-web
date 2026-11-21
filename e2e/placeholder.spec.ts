import { expect, test } from '@playwright/test';

test('the placeholder page loads', async ({ page }) => {
  const response = await page.goto('/');
  expect(response?.ok()).toBe(true);
  await expect(page).toHaveTitle('Calendar Notes');
  await expect(
    page.getByRole('heading', { name: 'Calendar Notes' }),
  ).toBeVisible();
});
