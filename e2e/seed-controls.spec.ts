import { expect, test } from '@playwright/test';

test(`GIVEN the running web app
  WHEN the front page is opened and has finished loading
  THEN it has no seed controls`, async ({ page }) => {
  // Arrange

  // Act
  // Reason: the seed panel loads on its own, after the page opens, so the check waits until nothing is loading and the app shows; checked any sooner, a missing button would pass before the panel could appear.
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  // Assert
  await expect(
    page.getByRole('button', { name: 'Reset to samples' }),
  ).toHaveCount(0);
});
