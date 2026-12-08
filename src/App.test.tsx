import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IndexedDbEventStore } from './data/indexeddb-event-store';
import App from './App';

function ShowAddress() {
  const { pathname } = useLocation();
  return <output aria-label="address">{pathname}</output>;
}

// The browser's router comes from main.tsx; a test router opens the app at any address.
async function openAt(address: string) {
  const store = await IndexedDbEventStore.open();
  render(
    <MemoryRouter initialEntries={[address]}>
      <App store={store} />
      <ShowAddress />
    </MemoryRouter>,
  );
  return store;
}

const address = () => screen.getByRole('status', { name: 'address' });

describe('App', () => {
  beforeEach(() => {
    // A fresh database per test, so no test sees another test's events.
    globalThis.indexedDB = new IDBFactory();
    // Only the clock is faked, so the store's and Testing Library's own timers still run.
    vi.useFakeTimers({
      now: new Date('2026-12-07T10:00:00'),
      toFake: ['Date'],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
  });

  it(`GIVEN today is Monday 2026-12-07, with an event today and one tomorrow
    WHEN the app opens at /
    THEN it goes to /day/2026-12-07 and shows today's day view, with only today's event`, async () => {
    const store = await IndexedDbEventStore.open();
    await store.add({ title: 'Team lunch', date: '2026-12-07' });
    await store.add({ title: 'Gym', date: '2026-12-08' });
    render(
      <MemoryRouter initialEntries={['/']}>
        <App store={store} />
        <ShowAddress />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Monday 7 December 2026' }),
    ).toBeDefined();
    expect(address().textContent).toBe('/day/2026-12-07');
    expect(
      await screen.findByRole('article', { name: 'Team lunch' }),
    ).toBeDefined();
    expect(screen.queryByRole('article', { name: 'Gym' })).toBeNull();
  });

  it(`GIVEN today is Monday 2026-12-07
    WHEN the app opens at /day/2026-12-09
    THEN it shows that day's view`, async () => {
    await openAt('/day/2026-12-09');

    expect(
      await screen.findByRole('heading', {
        name: 'Wednesday 9 December 2026',
      }),
    ).toBeDefined();
  });

  it(`GIVEN today is Monday 2026-12-07
    WHEN the app opens at /week
    THEN it goes to /week/2026-12-07 and shows the week of today, Monday 7 to Sunday 13 December`, async () => {
    await openAt('/week');

    expect(
      await screen.findByRole('region', { name: 'Mon 7 Dec' }),
    ).toBeDefined();
    expect(screen.getByRole('region', { name: 'Sun 13 Dec' })).toBeDefined();
    expect(address().textContent).toBe('/week/2026-12-07');
  });

  it(`GIVEN today is Monday 2026-12-07
    WHEN the app opens at /week/2027-01-01, a Friday
    THEN it shows the week that holds that date, Monday 28 December to Sunday 3 January`, async () => {
    await openAt('/week/2027-01-01');

    expect(
      await screen.findByRole('region', { name: 'Mon 28 Dec' }),
    ).toBeDefined();
    expect(screen.getByRole('region', { name: 'Sun 3 Jan' })).toBeDefined();
  });
});

describe('App frame', () => {
  beforeEach(() => {
    // A fresh database per test, so no test sees another test's events.
    globalThis.indexedDB = new IDBFactory();
    // Only the clock is faked, so the store's and Testing Library's own timers still run.
    vi.useFakeTimers({
      now: new Date('2026-12-07T10:00:00'),
      toFake: ['Date'],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
  });

  it.each([
    ['day', '/day/2026-12-09', 'Wednesday 9 December 2026'],
    ['week', '/week/2026-12-09', '7 – 13 Dec 2026'],
  ])(
    `GIVEN the %s view at %s
    WHEN the app opens
    THEN the toolbar shows as the page's header, headed "%s", above the main area holding the view`,
    async (_view, at, label) => {
      await openAt(at);

      const header = screen.getByRole('banner');
      const main = screen.getByRole('main');
      expect(
        within(header).getByRole('heading', { level: 1, name: label }),
      ).toBeDefined();
      expect(
        await within(main).findByRole('region', { name: 'Wed 9 Dec' }),
      ).toBeDefined();
      expect(
        header.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    },
  );

  it(`GIVEN the week view on 2026-12-09
    WHEN Next week is clicked
    THEN the address and the view move to the next week, Monday 14 to Sunday 20 December`, async () => {
    await openAt('/week/2026-12-09');

    fireEvent.click(screen.getByRole('link', { name: 'Next week' }));

    expect(address().textContent).toBe('/week/2026-12-16');
    expect(
      screen.getByRole('heading', { level: 1, name: '14 – 20 Dec 2026' }),
    ).toBeDefined();
    expect(
      await screen.findByRole('region', { name: 'Mon 14 Dec' }),
    ).toBeDefined();
  });

  it(`GIVEN the day view on 2026-12-09
    WHEN the Week tab is clicked
    THEN the week view shows the week that holds 2026-12-09`, async () => {
    await openAt('/day/2026-12-09');

    fireEvent.click(screen.getByRole('link', { name: 'Week' }));

    expect(address().textContent).toBe('/week/2026-12-09');
    expect(
      await screen.findByRole('region', { name: 'Mon 7 Dec' }),
    ).toBeDefined();
  });

  it(`GIVEN today is Monday 2026-12-07 and the week view on 2026-12-16
    WHEN Today is clicked
    THEN the week view moves to today's week`, async () => {
    await openAt('/week/2026-12-16');

    fireEvent.click(screen.getByRole('link', { name: 'Today' }));

    expect(address().textContent).toBe('/week/2026-12-07');
    expect(
      await screen.findByRole('region', { name: 'Mon 7 Dec' }),
    ).toBeDefined();
  });
});
