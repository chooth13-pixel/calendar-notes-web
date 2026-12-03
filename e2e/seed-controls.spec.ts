import { expect, test } from '@playwright/test';

test(`GIVEN the running web app
  WHEN the front page is opened
  THEN it has no seed controls`, async ({ page }) => {
  // Arrange: the web app runs at BASE_URL, built as the real app.

  // Act
  await page.goto('/');

  // Assert
  await expect(
    page.getByRole('heading', { name: 'Calendar Notes' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Reset to samples' }),
  ).toHaveCount(0);
});
