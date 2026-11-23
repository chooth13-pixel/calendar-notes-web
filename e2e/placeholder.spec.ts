import { expect, test } from '@playwright/test';

test('given the running web app, when the front page is opened, then the placeholder page loads', async ({
  page,
}) => {
  // Arrange: the web app runs at BASE_URL.

  // Act
  const response = await page.goto('/');

  // Assert
  expect(response?.ok()).toBe(true);
  await expect(page).toHaveTitle('Calendar Notes');
  await expect(
    page.getByRole('heading', { name: 'Calendar Notes' }),
  ).toBeVisible();
});
