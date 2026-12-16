import AxeBuilder from '@axe-core/playwright';
import { type Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

// The rule sets that together make up WCAG 2.2 level AA, as axe tags them.
const wcag22aa = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

// Scans the page as it is now and lists each problem as its rule and the elements it found, so a failing test names both.
// Use it as: expect(await accessibilityProblems(page)).toEqual([])
async function accessibilityProblems(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(wcag22aa)
    .analyze();
  return violations.map(
    (violation) =>
      `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`,
  );
}

const wednesday = (page: Page) =>
  page.getByRole('region', { name: 'Wed 9 Dec' });

// Reason: a holiday with a colour shows every part an event card can show, so the scans see them all.
async function addHoliday(page: Page, title: string): Promise<void> {
  await wednesday(page).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Title').fill(title);
  await form.getByLabel('Blue').check();
  await form.getByLabel('Holiday').check();
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toBeHidden();
}

test.beforeEach(async ({ page }) => {
  // Reason: noon keeps the day the same whatever the browser's time zone.
  await page.clock.setFixedTime(new Date('2026-12-09T12:00:00'));
});

for (const view of ['day', 'week', 'month']) {
  test(`GIVEN the ${view} view with a holiday on Wednesday 9 December
    WHEN the page is scanned for accessibility problems
    THEN it has none at WCAG 2.2 AA`, async ({ page }) => {
    // Arrange
    await page.goto(`/${view}/2026-12-09`);
    await addHoliday(page, 'Christmas market');

    // Act
    const problems = await accessibilityProblems(page);

    // Assert
    expect(problems).toEqual([]);
  });
}

test(`GIVEN the day view of Wednesday 9 December
  WHEN the new event form is open and the page is scanned
  THEN it has no accessibility problems at WCAG 2.2 AA`, async ({ page }) => {
  // Arrange
  await page.goto('/day/2026-12-09');
  await wednesday(page).click();
  await expect(page.getByRole('dialog')).toBeVisible();

  // Act
  const problems = await accessibilityProblems(page);

  // Assert
  expect(problems).toEqual([]);
});

test(`GIVEN a holiday on Wednesday 9 December
  WHEN its edit form is open and the page is scanned
  THEN it has no accessibility problems at WCAG 2.2 AA`, async ({ page }) => {
  // Arrange
  await page.goto('/day/2026-12-09');
  await addHoliday(page, 'Christmas market');
  await page.getByRole('button', { name: 'Christmas market' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();

  // Act
  const problems = await accessibilityProblems(page);

  // Assert
  expect(problems).toEqual([]);
});

test(`GIVEN the day view of Wednesday 9 December
  WHEN the Data menu is open and the page is scanned
  THEN it has no accessibility problems at WCAG 2.2 AA`, async ({ page }) => {
  // Arrange
  await page.goto('/day/2026-12-09');
  await page.getByRole('button', { name: 'Data' }).click();
  await expect(page.getByRole('button', { name: 'Export' })).toBeVisible();

  // Act
  const problems = await accessibilityProblems(page);

  // Assert
  expect(problems).toEqual([]);
});

test(`GIVEN the day view of Wednesday 9 December with no events
  WHEN a keyboard user tabs through the toolbar, adds Dentist with New event, tabs on to Dentist, opens it with Enter, then presses Escape
  THEN focus moves through each control in turn, each form opens and closes, and focus goes back to the control that opened it`, async ({
  page,
}) => {
  // Arrange
  await page.goto('/day/2026-12-09');
  const form = page.getByRole('dialog');
  const views = page.getByRole('navigation', { name: 'Views' });
  const newEvent = page.getByRole('button', { name: 'New event' });
  const dentist = page.getByRole('button', { name: 'Dentist' });
  // Reason: the page draws after the event store opens, and a Tab pressed before that lands nowhere.
  await expect(newEvent).toBeVisible();

  // Act and assert
  for (const control of [
    page.getByRole('link', { name: 'Today' }),
    page.getByRole('link', { name: 'Previous day' }),
    page.getByRole('link', { name: 'Next day' }),
    views.getByRole('link', { name: 'Day' }),
    views.getByRole('link', { name: 'Week' }),
    views.getByRole('link', { name: 'Month' }),
    newEvent,
  ]) {
    await page.keyboard.press('Tab');
    await expect(control).toBeFocused();
  }
  await page.keyboard.press('Enter');
  await expect(form.getByLabel('Title')).toBeFocused();
  await page.keyboard.type('Dentist');
  await page.keyboard.press('Enter');
  await expect(form).toBeHidden();
  await expect(newEvent).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Data' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dentist).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(form.getByLabel('Title')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(form).toBeHidden();
  await expect(dentist).toBeFocused();
});
