import { expect, test } from '@playwright/test';

test(`GIVEN the browser's clock is on 7 December 2026
  WHEN the app is opened
  THEN today's day view shows`, async ({ page }) => {
  // Arrange
  // Reason: noon keeps the day the same whatever the browser's time zone.
  await page.clock.setFixedTime(new Date('2026-12-07T12:00:00'));

  // Act
  const response = await page.goto('/');

  // Assert
  expect(response?.ok()).toBe(true);
  await expect(page).toHaveTitle('Calendar Notes');
  await expect(
    page.getByRole('heading', { name: 'Monday 7 December 2026' }),
  ).toBeVisible();
});
