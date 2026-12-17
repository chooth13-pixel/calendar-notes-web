import { expect, test, type Page } from '@playwright/test';
import { format, isWeekend, previousFriday } from 'date-fns';
import { busyEvents, eventCount, seedStore } from './seed';

// Times how fast each view draws its cards with a busy two years of events stored, on a processor slowed as Lighthouse slows it for a phone. It prints the middle result of each timing next to the mark, and never fails on a slow number, because it measures rather than gates.
// Use it as: BASE_URL=<address> npm run time:views

const slowdown = 4;
const repeats = 5;
const markMs = 200;

type View = 'day' | 'week' | 'month';
const tabLabel = (view: View) => view[0].toUpperCase() + view.slice(1);

// Waits until the view's cards show, which happens once the events have been read.
// Reason: each view's toolbar has its own "Previous <view>" link, so the link says which view is showing.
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

async function firstLoad(page: Page, day: string) {
  await page.goto(`/day/${day}`);
  const elapsed = await waitForCards(page, 'day', 'navigation');
  return Number(await elapsed.jsonValue());
}

// Opens another view fresh, then taps the target view's tab.
// Reason: nothing of the target view is then cached.
async function switchTo(page: Page, day: string, view: View) {
  const from: View = view === 'day' ? 'week' : 'day';
  await page.goto(`/${from}/${day}`);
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
  // Reason: the busy events fall on weekdays only, so at a weekend the timing uses the Friday before, which has cards to wait for.
  const now = new Date();
  const day = format(isWeekend(now) ? previousFriday(now) : now, 'yyyy-MM-dd');
  await page.goto(`/day/${day}`);
  await seedStore(page, busyEvents(day));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: slowdown });

  const timings: [string, () => Promise<number>][] = [
    ['First load, day view', () => firstLoad(page, day)],
    ['Switch to day view', () => switchTo(page, day, 'day')],
    ['Switch to week view', () => switchTo(page, day, 'week')],
    ['Switch to month view', () => switchTo(page, day, 'month')],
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
