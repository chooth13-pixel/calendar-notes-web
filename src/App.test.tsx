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
    // Reason: a fresh database per test, so no test sees another test's events.
    globalThis.indexedDB = new IDBFactory();
    // Reason: only the clock is faked, so the store's and Testing Library's own timers still run.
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
    // Arrange
    const store = await IndexedDbEventStore.open();
    await store.add({ title: 'Team lunch', date: '2026-12-07' });
    await store.add({ title: 'Gym', date: '2026-12-08' });

    // Act
    render(
      <MemoryRouter initialEntries={['/']}>
        <App store={store} />
        <ShowAddress />
      </MemoryRouter>,
    );

    // Assert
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
    // Arrange: the shared setup sets the clock

    // Act
    await openAt('/day/2026-12-09');

    // Assert
    expect(
      await screen.findByRole('heading', {
        name: 'Wednesday 9 December 2026',
      }),
    ).toBeDefined();
  });

  it(`GIVEN today is Monday 2026-12-07
    WHEN the app opens at /week
    THEN it goes to /week/2026-12-07 and shows the week of today, Monday 7 to Sunday 13 December`, async () => {
    // Arrange: the shared setup sets the clock

    // Act
    await openAt('/week');

    // Assert
    expect(
      await screen.findByRole('region', { name: 'Mon 7 Dec' }),
    ).toBeDefined();
    expect(screen.getByRole('region', { name: 'Sun 13 Dec' })).toBeDefined();
    expect(address().textContent).toBe('/week/2026-12-07');
  });

  it(`GIVEN today is Monday 2026-12-07
    WHEN the app opens at /week/2027-01-01, a Friday
    THEN it shows the week that holds that date, Monday 28 December to Sunday 3 January`, async () => {
    // Arrange: the shared setup sets the clock

    // Act
    await openAt('/week/2027-01-01');

    // Assert
    expect(
      await screen.findByRole('region', { name: 'Mon 28 Dec' }),
    ).toBeDefined();
    expect(screen.getByRole('region', { name: 'Sun 3 Jan' })).toBeDefined();
  });

  it(`GIVEN today is Monday 2026-12-07
    WHEN the app opens at /month
    THEN it goes to /month/2026-12-07 and shows the month of today, Monday 30 November to Sunday 10 January`, async () => {
    // Arrange: the shared setup sets the clock

    // Act
    await openAt('/month');

    // Assert
    expect(
      await screen.findByRole('region', { name: 'Mon 30 Nov' }),
    ).toBeDefined();
    expect(screen.getByRole('region', { name: 'Sun 10 Jan' })).toBeDefined();
    expect(address().textContent).toBe('/month/2026-12-07');
  });

  it(`GIVEN today is Monday 2026-12-07
    WHEN the app opens at /month/2027-01-15
    THEN it shows the month that holds that date, Monday 28 December to Sunday 7 February`, async () => {
    // Arrange: the shared setup sets the clock

    // Act
    await openAt('/month/2027-01-15');

    // Assert
    expect(
      await screen.findByRole('region', { name: 'Mon 28 Dec' }),
    ).toBeDefined();
    expect(screen.getByRole('region', { name: 'Sun 7 Feb' })).toBeDefined();
  });
});

describe('App frame', () => {
  beforeEach(() => {
    // Reason: a fresh database per test, so no test sees another test's events.
    globalThis.indexedDB = new IDBFactory();
    // Reason: only the clock is faked, so the store's and Testing Library's own timers still run.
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
    ['month', '/month/2026-12-09', 'December 2026'],
  ])(
    `GIVEN the %s view at %s
    WHEN the app opens
    THEN the toolbar shows as the page's header, headed "%s", above the main area holding the view`,
    async (_view, at, label) => {
      // Arrange: the shared setup sets the clock

      // Act
      await openAt(at);

      // Assert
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
    // Arrange
    await openAt('/week/2026-12-09');

    // Act
    fireEvent.click(screen.getByRole('link', { name: 'Next week' }));

    // Assert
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
    // Arrange
    await openAt('/day/2026-12-09');

    // Act
    fireEvent.click(screen.getByRole('link', { name: 'Week' }));

    // Assert
    expect(address().textContent).toBe('/week/2026-12-09');
    expect(
      await screen.findByRole('region', { name: 'Mon 7 Dec' }),
    ).toBeDefined();
  });

  it(`GIVEN today is Monday 2026-12-07 and the week view on 2026-12-16
    WHEN Today is clicked
    THEN the week view moves to today's week`, async () => {
    // Arrange
    await openAt('/week/2026-12-16');

    // Act
    fireEvent.click(screen.getByRole('link', { name: 'Today' }));

    // Assert
    expect(address().textContent).toBe('/week/2026-12-07');
    expect(
      await screen.findByRole('region', { name: 'Mon 7 Dec' }),
    ).toBeDefined();
  });
  it(`GIVEN the month view on 2026-12-09
    WHEN Next month is clicked
    THEN the address and the view move to January 2027, on the same day`, async () => {
    // Arrange
    await openAt('/month/2026-12-09');

    // Act
    fireEvent.click(screen.getByRole('link', { name: 'Next month' }));

    // Assert
    expect(address().textContent).toBe('/month/2027-01-09');
    expect(
      screen.getByRole('heading', { level: 1, name: 'January 2027' }),
    ).toBeDefined();
    expect(
      await screen.findByRole('region', { name: 'Sun 7 Feb' }),
    ).toBeDefined();
  });

  it(`GIVEN the week view on 2026-12-31
    WHEN the Month tab is clicked
    THEN the month view shows December 2026, and its address keeps 2026-12-31`, async () => {
    // Arrange
    await openAt('/week/2026-12-31');

    // Act
    fireEvent.click(screen.getByRole('link', { name: 'Month' }));

    // Assert
    expect(address().textContent).toBe('/month/2026-12-31');
    expect(
      await screen.findByRole('region', { name: 'Mon 30 Nov' }),
    ).toBeDefined();
  });

  it(`GIVEN the month view on 2026-12-31
    WHEN the Day tab is clicked
    THEN the day view shows 2026-12-31, the same day`, async () => {
    // Arrange
    await openAt('/month/2026-12-31');

    // Act
    fireEvent.click(screen.getByRole('link', { name: 'Day' }));

    // Assert
    expect(address().textContent).toBe('/day/2026-12-31');
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Thursday 31 December 2026',
      }),
    ).toBeDefined();
  });

  it(`GIVEN the day view on 2026-12-31
    WHEN a file that is not a Calendar Notes export is chosen for import
    THEN the notice banner shows its error above the toolbar`, async () => {
    // Arrange
    await openAt('/day/2026-12-31');
    fireEvent.click(screen.getByRole('button', { name: 'Data' }));
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));

    // Act
    fireEvent.change(screen.getByLabelText('Import file'), {
      target: {
        files: [
          new File(['not json {'], 'notes.json', { type: 'application/json' }),
        ],
      },
    });

    // Assert
    const alert = await screen.findByRole('alert');
    const toolbar = screen
      .getByRole('heading', { level: 1 })
      .closest('header')!;
    expect(alert.compareDocumentPosition(toolbar)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(toolbar.contains(alert)).toBe(false);
  });
  it.each([
    ['day', '/day/2026-11-31', '/day/2026-12-07'],
    ['week', '/week/2026-13-01', '/week/2026-12-07'],
    ['month', '/month/2026-12-1x', '/month/2026-12-07'],
  ])(
    `GIVEN today is Monday 2026-12-07
    WHEN the app opens a %s view at %s, which isn't a real day
    THEN it goes to %s
    AND a notice says the address had no valid date`,
    async (_view, badAddress, todayAddress) => {
      // Arrange: the shared setup sets the clock

      // Act
      await openAt(badAddress);

      // Assert
      expect((await screen.findByRole('alert')).textContent).toMatch(
        "That address had no valid date, so here's today.",
      );
      expect(address().textContent).toBe(todayAddress);
    },
  );
});
