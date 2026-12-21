import { expect, test, type Page } from '@playwright/test';
import { type CalendarEvent } from '../src/data/event-store';
import { sampleEvents } from '../src/dev/sample-events';
import { seedStore } from '../view-timing/seed';

// Makes the README's pictures from the sample events:
// - `media/screenshot.png`, the week view
// - `media/demo.webm`, a short walk through the day, week and month views that adds an event
// The README says how to turn the recording into `media/demo.gif`.
// Use it as: BASE_URL=<address> npm run media

const shownDay = '2026-12-09';
// Reason: a fixed clock keeps "today", and so every picture, the same on each run.
const now = new Date(`${shownDay}T10:00:00`);
// Reason: the holds pace the recording so a viewer can follow each step; they never wait for the page, which the expect lines do.
const hold = (ms = 2500) => new Promise((resolve) => setTimeout(resolve, ms));

const samples = (): CalendarEvent[] => {
  const stamp = now.toISOString();
  return sampleEvents(now).map((event, index) => ({
    ...event,
    isHoliday: event.isHoliday ?? false,
    id: `sample-${index}`,
    createdAt: stamp,
    updatedAt: stamp,
  }));
};

async function openWithSamples(page: Page, address: string) {
  await page.clock.setFixedTime(now);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await seedStore(page, samples());
  await page.goto(address);
  await expect(page.locator('main article').first()).toBeVisible();
}

test('the week view screenshot', async ({ page }) => {
  await openWithSamples(page, `/week/${shownDay}`);
  await page.screenshot({ path: 'media/screenshot.png' });
});

test('the demo recording walks through the views and adds an event', async ({
  page,
}) => {
  await openWithSamples(page, `/day/${shownDay}`);
  await hold();
  for (const view of ['Week', 'Month']) {
    await page.getByRole('link', { name: view, exact: true }).click();
    await expect(page.locator('main article').first()).toBeVisible();
    await hold();
  }
  await page.getByRole('link', { name: 'Day', exact: true }).click();
  await expect(page.locator('main article').first()).toBeVisible();
  await hold(1500);
  await page.getByRole('button', { name: 'New event' }).click();
  await hold(1000);
  await page.getByLabel('Title').pressSequentially('Team lunch', {
    delay: 120,
  });
  await hold(1000);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Team lunch')).toBeVisible();
  await hold(3000);
  await page.close();
  await page.video()?.saveAs('media/demo.webm');
});
