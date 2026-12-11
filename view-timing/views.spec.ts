import { expect, test, type Page } from '@playwright/test';
import { format } from 'date-fns';
import { busyEvents, eventCount, seedStore } from './seed';

// Times how fast each view draws its cards with a busy two years of events stored, on a processor slowed as Lighthouse slows it for a phone. It prints the middle result of each timing next to the mark, and never fails on a slow number, because it measures rather than gates.

const slowdown = 4;
const repeats = 5;
const markMs = 200;

type View = 'day' | 'week' | 'month';
const tabLabel = (view: View) => view[0].toUpperCase() + view.slice(1);

// Each view's toolbar has its own "Previous <view>" link, so the link says which view is showing; its cards show once the events have been read.
const waitForCards = (page: Page, view: View, since: string) =>
  page.waitForFunction(
    ({ label, since }) => {
      const showing = document.querySelector(
        `a[aria-label="Previous ${label}"]`,
      );
      const cards = document.querySelector('main article');
      const start =
        since === 'navigation'
          ? 0
          : (window as unknown as { tapAt: number }).tapAt;
      return showing && cards ? performance.now() - start : false;
    },
    { label: view, since },
    { polling: 'raf' },
  );

const middle = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

async function firstLoad(page: Page, today: string) {
  await page.goto(`/day/${today}`);
  const elapsed = await waitForCards(page, 'day', 'navigation');
  return Number(await elapsed.jsonValue());
}

// Opens another view fresh, so nothing of the target view is cached, then taps the target view's tab.
async function switchTo(page: Page, today: string, view: View) {
  const from: View = view === 'day' ? 'week' : 'day';
  await page.goto(`/${from}/${today}`);
  await waitForCards(page, from, 'navigation');
  await page.evaluate((label) => {
    const tab = [
      ...document.querySelectorAll<HTMLAnchorElement>(
        'nav[aria-label="Views"] a',
      ),
    ].find((link) => link.textContent === label);
    (window as unknown as { tapAt: number }).tapAt = performance.now();
    tab?.click();
  }, tabLabel(view));
  const elapsed = await waitForCards(page, view, 'tap');
  return Number(await elapsed.jsonValue());
}

test(`time each view with ${eventCount} events stored`, async ({ page }) => {
  const today = format(new Date(), 'yyyy-MM-dd');
  await page.goto(`/day/${today}`);
  await seedStore(page, busyEvents(today));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: slowdown });

  const timings: [string, () => Promise<number>][] = [
    ['First load, day view', () => firstLoad(page, today)],
    ['Switch to day view', () => switchTo(page, today, 'day')],
    ['Switch to week view', () => switchTo(page, today, 'week')],
    ['Switch to month view', () => switchTo(page, today, 'month')],
  ];
  const lines = [
    `${eventCount} events stored, processor ${slowdown}x slower, middle of ${repeats} runs:`,
  ];
  for (const [name, measure] of timings) {
    const results: number[] = [];
    for (let run = 0; run < repeats; run++) results.push(await measure());
    expect(results, name).toHaveLength(repeats);
    const ms = Math.round(middle(results));
    const verdict = ms <= markMs ? 'within' : 'OVER';
    lines.push(
      `  ${name}: ${ms} ms, ${verdict} the ${markMs} ms mark (runs: ${results.map(Math.round).join(', ')})`,
    );
  }
  console.log(lines.join('\n'));
});
