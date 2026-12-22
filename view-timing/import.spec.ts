import { expect, test, type Page } from '@playwright/test';
import { format } from 'date-fns';
import { type ExportFile } from '../src/data/export-file';
import packageJson from '../package.json' with { type: 'json' };
import { busyEvents, seedStore } from './seed';

// Use it as: BASE_URL=<address> npm run time:views -- import.spec.ts

// Reason: the app reads its schema version from package.json with a plain import, which Playwright's loader refuses, so the file's version is worked out here the same way.
const schemaVersion = packageJson.version.split('.').slice(0, 2).join('.');

const sizes = [5000, 20000];
const slowdown = 4;
const repeats = 5;
const markMs = 1000;

type TimingWindow = { importText: string; startedAt: number };
type ImportRun = { check: number; swap: number; total: number };

const elapsedUntil = async (page: Page, shown: 'question' | 'imported') => {
  const elapsed = await page.waitForFunction(
    (shown) => {
      const question = document.querySelector('dialog[open]');
      const imported = [...document.querySelectorAll('main article')].some(
        (card) => card.textContent?.includes('Imported event'),
      );
      const done = shown === 'question' ? question : !question && imported;
      return done
        ? performance.now() - (window as unknown as TimingWindow).startedAt
        : false;
    },
    shown,
    { polling: 'raf' },
  );
  return Number(await elapsed.jsonValue());
};

const chooseFile = (page: Page) =>
  page.evaluate(() => {
    const timing = window as unknown as TimingWindow;
    const input = document.querySelector<HTMLInputElement>(
      'input[aria-label="Import file"]',
    );
    if (!input) throw new Error('The Data menu has no import file input');
    const files = new DataTransfer();
    files.items.add(
      new File([timing.importText], 'calendar-notes-import.json', {
        type: 'application/json',
      }),
    );
    input.files = files.files;
    timing.startedAt = performance.now();
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });

const tapReplace = (page: Page) =>
  page.evaluate(() => {
    const replace = [
      ...document.querySelectorAll<HTMLButtonElement>('dialog[open] button'),
    ].find((button) => button.textContent === 'Replace');
    (window as unknown as TimingWindow).startedAt = performance.now();
    replace?.click();
  });

async function importOnce(
  page: Page,
  today: string,
  count: number,
  fileText: string,
): Promise<ImportRun> {
  await seedStore(page, busyEvents(today, count));
  await page.goto(`/week/${today}`);
  await page.locator('main article').first().waitFor();
  await page.evaluate((text) => {
    (window as unknown as TimingWindow).importText = text;
  }, fileText);
  await page.getByRole('button', { name: 'Data' }).click();

  await chooseFile(page);
  const check = await elapsedUntil(page, 'question');
  await tapReplace(page);
  const swap = await elapsedUntil(page, 'imported');
  return { check, swap, total: check + swap };
}

for (const count of sizes) {
  test(`time importing ${count} events over ${count} stored`, async ({
    page,
  }) => {
    const today = format(new Date(), 'yyyy-MM-dd');
    const file: ExportFile = {
      schemaVersion,
      exportedAt: new Date().toISOString(),
      events: busyEvents(today, count, 'Imported event'),
    };
    const fileText = JSON.stringify(file);
    // Reason: the week view always shows weekdays, so it has cards on any day the timing runs.
    await page.goto(`/week/${today}`);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: slowdown });

    const runs: ImportRun[] = [];
    for (let run = 0; run < repeats; run++)
      runs.push(await importOnce(page, today, count, fileText));
    expect(runs).toHaveLength(repeats);

    const middle = [...runs].sort((a, b) => a.total - b.total)[
      Math.floor(repeats / 2)
    ];
    const ms = Math.round(middle.total);
    const verdict = ms <= markMs ? 'within' : 'OVER';
    console.log(
      [
        `${count} events imported over ${count} stored, processor ${slowdown}x slower, middle of ${repeats} runs:`,
        `  Import: ${ms} ms, ${verdict} the ${markMs} ms mark (check ${Math.round(middle.check)} ms, then replace ${Math.round(middle.swap)} ms; runs: ${runs.map((run) => Math.round(run.total)).join(', ')})`,
      ].join('\n'),
    );
  });
}
