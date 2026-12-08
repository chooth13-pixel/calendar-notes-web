import { expect, test } from '@playwright/test';

test(`GIVEN the running web app
  WHEN the front page is opened
  THEN it has no seed controls`, async ({ page }) => {
  // Arrange

  // Act
  await page.goto('/');

  // Assert
  await expect(
    page.getByRole('button', { name: 'Reset to samples' }),
  ).toHaveCount(0);
});
