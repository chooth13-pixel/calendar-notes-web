import { type Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

type View = 'Day' | 'Week' | 'Month';
const allViews: View[] = ['Day', 'Week', 'Month'];

const wednesday = (page: Page) =>
  page.getByRole('region', { name: 'Wed 9 Dec' });

const eventOnWednesday = (page: Page, title: string) =>
  wednesday(page).getByRole('article', { name: title });

async function openView(page: Page, view: View): Promise<void> {
  await page
    .getByRole('navigation', { name: 'Views' })
    .getByRole('link', { name: view })
    .click();
}

async function addEvent(page: Page, title: string): Promise<void> {
  await wednesday(page).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Title').fill(title);
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toBeHidden();
}

async function openEvent(page: Page, title: string) {
  await eventOnWednesday(page, title).getByRole('button').click();
  return page.getByRole('dialog');
}

test.beforeEach(async ({ page }) => {
  // Reason: noon keeps the day the same whatever the browser's time zone.
  await page.clock.setFixedTime(new Date('2026-12-09T12:00:00'));
});

test(`GIVEN the month view of December 2026 with no events
  WHEN the user adds an event called Dentist on Wednesday 9 December
  THEN Dentist shows on Wednesday in the day, week and month views`, async ({
  page,
}) => {
  // Arrange
  await page.goto('/month/2026-12-09');

  // Act
  await addEvent(page, 'Dentist');

  // Assert
  for (const view of allViews) {
    await openView(page, view);
    await expect(eventOnWednesday(page, 'Dentist')).toBeVisible();
  }
});

test(`GIVEN an event called Dentist on Wednesday 9 December
  WHEN the user renames it to Doctor in the week view
  THEN Doctor shows on Wednesday in the day, week and month views
  AND Dentist is gone from all of them`, async ({ page }) => {
  // Arrange
  await page.goto('/week/2026-12-09');
  await addEvent(page, 'Dentist');
  const form = await openEvent(page, 'Dentist');

  // Act
  await form.getByLabel('Title').fill('Doctor');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toBeHidden();

  // Assert
  for (const view of allViews) {
    await openView(page, view);
    await expect(eventOnWednesday(page, 'Doctor')).toBeVisible();
    await expect(page.getByRole('article', { name: 'Dentist' })).toHaveCount(0);
  }
});

test(`GIVEN an event called Dentist on Wednesday 9 December
  WHEN the user deletes it in the day view and confirms
  THEN Dentist is gone from the day, week and month views`, async ({
  page,
}) => {
  // Arrange
  await page.goto('/day/2026-12-09');
  await addEvent(page, 'Dentist');
  const form = await openEvent(page, 'Dentist');

  // Act
  await form.getByRole('button', { name: 'Delete' }).click();
  await form.getByRole('button', { name: 'Delete' }).click();
  await expect(form).toBeHidden();

  // Assert
  for (const view of allViews) {
    await openView(page, view);
    await expect(wednesday(page)).toBeVisible();
    await expect(page.getByRole('article', { name: 'Dentist' })).toHaveCount(0);
  }
});

test(`GIVEN an event called Dentist on Wednesday 9 December
  WHEN the user moves it to Friday 11 December in the day view
  THEN the day view stays on Wednesday, without Dentist
  AND Dentist shows on Friday in the day, week and month views`, async ({
  page,
}) => {
  // Arrange
  await page.goto('/day/2026-12-09');
  await addEvent(page, 'Dentist');
  const form = await openEvent(page, 'Dentist');

  // Act
  await form.getByLabel('Date').fill('2026-12-11');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toBeHidden();

  // Assert
  await expect(wednesday(page)).toBeVisible();
  await expect(page.getByRole('article', { name: 'Dentist' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Next day' }).click();
  await page.getByRole('link', { name: 'Next day' }).click();
  for (const view of allViews) {
    await openView(page, view);
    await expect(
      page
        .getByRole('region', { name: 'Fri 11 Dec' })
        .getByRole('article', { name: 'Dentist' }),
    ).toBeVisible();
  }
});
