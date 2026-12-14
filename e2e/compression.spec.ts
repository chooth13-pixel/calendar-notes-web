import { expect, test } from '@playwright/test';

test(`GIVEN a browser that accepts compressed files
  WHEN the app is opened
  THEN its script arrives compressed`, async ({ page }) => {
  // Arrange
  const scriptResponse = page.waitForResponse(
    (response) => response.request().resourceType() === 'script',
  );

  // Act
  await page.goto('/');

  // Assert
  const script = await scriptResponse;
  expect(script.headers()['content-encoding']).toBe('gzip');
});
