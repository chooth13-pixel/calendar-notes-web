import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';

const views = [
  { name: 'day view', address: '/day/2026-12-09' },
  { name: 'week view', address: '/week/2026-12-09' },
];

const wednesday = (page: Page) =>
  page.getByRole('region', { name: 'Wed 9 Dec' });

async function addEvent(page: Page, title: string): Promise<void> {
  await wednesday(page).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Title').fill(title);
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toBeHidden();
}

async function openEvent(page: Page, title: string) {
  await page.getByRole('button', { name: title }).click();
  return page.getByRole('dialog');
}

for (const view of views) {
  test.describe(`in the ${view.name}`, () => {
    test.beforeEach(async ({ page }) => {
      // Noon keeps the day the same whatever the browser's time zone.
      await page.clock.setFixedTime(new Date('2026-12-09T12:00:00'));
      await page.goto(view.address);
    });

    test(`GIVEN Wednesday 9 December with no events
      WHEN the user adds an event called Dentist on Wednesday
      THEN Dentist shows on Wednesday`, async ({ page }) => {
      // Arrange

      // Act
      await addEvent(page, 'Dentist');

      // Assert
      await expect(
        wednesday(page).getByRole('article', { name: 'Dentist' }),
      ).toBeVisible();
    });

    test(`GIVEN an event called Dentist on Wednesday
      WHEN the user renames it to Doctor
      THEN Doctor shows on Wednesday
      AND Dentist is gone`, async ({ page }) => {
      // Arrange
      await addEvent(page, 'Dentist');
      const form = await openEvent(page, 'Dentist');

      // Act
      await form.getByLabel('Title').fill('Doctor');
      await form.getByRole('button', { name: 'Save' }).click();

      // Assert
      await expect(
        wednesday(page).getByRole('article', { name: 'Doctor' }),
      ).toBeVisible();
      await expect(page.getByRole('article', { name: 'Dentist' })).toHaveCount(
        0,
      );
    });

    test(`GIVEN an event called Dentist on Wednesday
      WHEN the user deletes it and confirms
      THEN Dentist is gone`, async ({ page }) => {
      // Arrange
      await addEvent(page, 'Dentist');
      const form = await openEvent(page, 'Dentist');

      // Act
      await form.getByRole('button', { name: 'Delete' }).click();
      await form.getByRole('button', { name: 'Delete' }).click();

      // Assert
      await expect(page.getByRole('article', { name: 'Dentist' })).toHaveCount(
        0,
      );
    });
  });
}
