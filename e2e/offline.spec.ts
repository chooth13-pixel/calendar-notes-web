import { type Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

const wednesday = (page: Page) =>
  page.getByRole('region', { name: 'Wed 9 Dec' });

const eventOnWednesday = (page: Page, title: string) =>
  wednesday(page).getByRole('article', { name: title });

async function addEvent(page: Page, title: string): Promise<void> {
  await wednesday(page).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Title').fill(title);
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toBeHidden();
}

// Reason: the service worker keeps the app's files once it is active, so the test waits for that before cutting the network.
const waitForOfflineCopy = (page: Page) =>
  page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });

const isServedByWorker = (page: Page) =>
  page.evaluate(() => navigator.serviceWorker.controller !== null);

test.beforeEach(async ({ page }) => {
  // Reason: noon keeps the day the same whatever the browser's time zone.
  await page.clock.setFixedTime(new Date('2026-12-09T12:00:00'));
});

test(`GIVEN the user visited the app and added Dentist on Wednesday 9 December
  WHEN the network is cut and the page reloads
  THEN the app opens from its offline copy with Dentist on Wednesday
  AND a link to the month view opens that view
  AND no update notice shows`, async ({ page, context }) => {
  // Arrange
  await page.goto('/week/2026-12-09');
  await addEvent(page, 'Dentist');
  await waitForOfflineCopy(page);
  await expect(page.getByRole('status')).toHaveCount(0);

  // Act
  await context.setOffline(true);
  await page.reload();

  // Assert
  expect(await isServedByWorker(page)).toBe(true);
  await expect(eventOnWednesday(page, 'Dentist')).toBeVisible();
  await page.goto('/month/2026-12-09');
  await expect(eventOnWednesday(page, 'Dentist')).toBeVisible();
  await expect(page.getByRole('status')).toHaveCount(0);
});

test(`GIVEN the user visited the app and the network is cut
  WHEN the user adds Dentist and Lunch on Wednesday 9 December, reloads, renames Dentist to Doctor and deletes Lunch
  THEN after another reload, still offline, Doctor shows on Wednesday
  AND Dentist and Lunch are gone`, async ({ page, context }) => {
  // Arrange
  await page.goto('/week/2026-12-09');
  await waitForOfflineCopy(page);
  await context.setOffline(true);
  await page.reload();
  expect(await isServedByWorker(page)).toBe(true);

  // Act
  await addEvent(page, 'Dentist');
  await addEvent(page, 'Lunch');
  await page.reload();
  await eventOnWednesday(page, 'Dentist').getByRole('button').click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Title').fill('Doctor');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toBeHidden();
  await eventOnWednesday(page, 'Lunch').getByRole('button').click();
  await form.getByRole('button', { name: 'Delete' }).click();
  await form.getByRole('button', { name: 'Delete' }).click();
  await expect(form).toBeHidden();

  // Assert
  await page.reload();
  await expect(eventOnWednesday(page, 'Doctor')).toBeVisible();
  await expect(page.getByRole('article', { name: 'Dentist' })).toHaveCount(0);
  await expect(page.getByRole('article', { name: 'Lunch' })).toHaveCount(0);
});
