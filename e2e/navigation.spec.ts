import { type Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

const pageHeading = (page: Page, label: string) =>
  page.getByRole('heading', { level: 1, name: label });

test.beforeEach(async ({ page }) => {
  // Reason: noon keeps the day the same whatever the browser's time zone.
  await page.clock.setFixedTime(new Date('2026-12-09T12:00:00'));
});

test(`GIVEN today, Wednesday 9 December, in the day view
  WHEN the user goes to the next day, back two days, then presses Today
  THEN each move shows the day they asked for, ending on today`, async ({
  page,
}) => {
  // Arrange
  await page.goto('/day/2026-12-09');

  // Act and assert
  await page.getByRole('link', { name: 'Next day' }).click();
  await expect(pageHeading(page, 'Thursday 10 December 2026')).toBeVisible();
  await page.getByRole('link', { name: 'Previous day' }).click();
  await page.getByRole('link', { name: 'Previous day' }).click();
  await expect(pageHeading(page, 'Tuesday 8 December 2026')).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(pageHeading(page, 'Wednesday 9 December 2026')).toBeVisible();
});

test(`GIVEN the month view of December 2026
  WHEN the user clicks the day number of Thursday 10 December
  THEN the day view of that day shows`, async ({ page }) => {
  // Arrange
  await page.goto('/month/2026-12-09');

  // Act
  await page.getByRole('link', { name: 'Thu 10 Dec' }).click();

  // Assert
  await expect(pageHeading(page, 'Thursday 10 December 2026')).toBeVisible();
});

test(`GIVEN the day view of Wednesday 9 December
  WHEN the user moves to the next day, opens the month view, then presses the browser's back button
  THEN the day view of Thursday 10 December shows again`, async ({ page }) => {
  // Arrange
  await page.goto('/day/2026-12-09');
  await page.getByRole('link', { name: 'Next day' }).click();
  await page
    .getByRole('navigation', { name: 'Views' })
    .getByRole('link', { name: 'Month' })
    .click();
  await expect(pageHeading(page, 'December 2026')).toBeVisible();

  // Act
  await page.goBack();

  // Assert
  await expect(pageHeading(page, 'Thursday 10 December 2026')).toBeVisible();
});

test(`GIVEN today, Wednesday 9 December
  WHEN the user edits the address to /day/2026-11-31, a day November doesn't have
  THEN today's day view shows, with a notice that the address had no valid date`, async ({
  page,
}) => {
  // Act
  await page.goto('/day/2026-11-31');

  // Assert
  await expect(pageHeading(page, 'Wednesday 9 December 2026')).toBeVisible();
  await expect(page).toHaveURL(/\/day\/2026-12-09$/);
  await expect(page.getByRole('alert')).toContainText(
    "That address had no valid date, so here's today.",
  );
});
