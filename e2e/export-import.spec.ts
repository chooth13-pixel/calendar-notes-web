import { type Browser, type Page } from '@playwright/test';
import { expect, stubForIds, test } from './fixtures';

type ImportFile = string | { name: string; mimeType: string; buffer: Buffer };

const day = (page: Page, label: string) =>
  page.getByRole('region', { name: label });

const eventOn = (page: Page, label: string, title: string) =>
  day(page, label).getByRole('article', { name: title });

async function addEvent(page: Page, label: string, title: string) {
  await day(page, label).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Title').fill(title);
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toBeHidden();
}

async function exportEvents(page: Page, savedAs: string) {
  await page.getByRole('button', { name: 'Data' }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export' }).click(),
  ]);
  await download.saveAs(savedAs);
}

async function chooseImportFile(page: Page, file: ImportFile) {
  await page.getByRole('button', { name: 'Data' }).click();
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: 'Import' }).click(),
  ]);
  await chooser.setFiles(file);
}

// A second browser session has its own empty storage, like the same calendar opened on another computer.
async function openOtherBrowser(browser: Browser, baseURL: string) {
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  await stubForIds(page);
  await page.clock.setFixedTime(new Date('2026-12-09T12:00:00'));
  return { context, page };
}

test.beforeEach(async ({ page }) => {
  // Noon keeps the day the same whatever the browser's time zone.
  await page.clock.setFixedTime(new Date('2026-12-09T12:00:00'));
});

test(`GIVEN Dentist on Wednesday 9 and Gym on Thursday 10 December, exported to a file
  AND another browser holding only Lunch on Wednesday 9 December
  WHEN the user imports the file in the other browser and chooses Replace
  THEN the other browser shows Dentist on Wednesday and Gym on Thursday
  AND Lunch is gone`, async ({ page, browser, baseURL }, testInfo) => {
  // Arrange
  const file = testInfo.outputPath('calendar-notes-export.json');
  await page.goto('/week/2026-12-09');
  await addEvent(page, 'Wed 9 Dec', 'Dentist');
  await addEvent(page, 'Thu 10 Dec', 'Gym');
  await exportEvents(page, file);
  const other = await openOtherBrowser(browser, baseURL!);
  await other.page.goto('/week/2026-12-09');
  await addEvent(other.page, 'Wed 9 Dec', 'Lunch');

  // Act
  await chooseImportFile(other.page, file);
  await other.page.getByRole('button', { name: 'Replace' }).click();

  // Assert
  await expect(eventOn(other.page, 'Wed 9 Dec', 'Dentist')).toBeVisible();
  await expect(eventOn(other.page, 'Thu 10 Dec', 'Gym')).toBeVisible();
  await expect(other.page.getByRole('article', { name: 'Lunch' })).toHaveCount(
    0,
  );
  await other.context.close();
});

test(`GIVEN Dentist on Wednesday 9 December
  WHEN the user imports a file that isn't a Calendar Notes export
  THEN a notice says the file isn't a Calendar Notes export
  AND Dentist still shows on Wednesday`, async ({ page }) => {
  // Arrange
  await page.goto('/week/2026-12-09');
  await addEvent(page, 'Wed 9 Dec', 'Dentist');

  // Act
  await chooseImportFile(page, {
    name: 'shopping-list.json',
    mimeType: 'application/json',
    buffer: Buffer.from('["milk", "eggs"]'),
  });

  // Assert
  await expect(page.getByRole('alert')).toContainText(
    "isn't a Calendar Notes export",
  );
  await expect(eventOn(page, 'Wed 9 Dec', 'Dentist')).toBeVisible();
});
