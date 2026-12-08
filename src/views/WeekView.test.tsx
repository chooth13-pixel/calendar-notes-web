import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventStore } from '../data/event-store';
import { EventStoreContext } from '../hooks/event-store-context';
import { IndexedDbEventStore } from '../data/indexeddb-event-store';
import { WeekView } from './WeekView';

function showWeek(store: EventStore, date: string): void {
  // A fresh client per test, with no retries, so a failed read shows at once and no cache carries over.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <EventStoreContext.Provider value={store}>
        <WeekView date={date} />
      </EventStoreContext.Provider>
    </QueryClientProvider>,
  );
}

const column = (name: string) => screen.getByRole('region', { name });

describe('WeekView', () => {
  beforeEach(() => {
    // A fresh database per test, so no test sees another test's events.
    globalThis.indexedDB = new IDBFactory();
    // Only the clock is faked, so TanStack Query's own timers still run; noon keeps the day the same in any zone.
    vi.useFakeTimers({
      toFake: ['Date'],
      now: new Date('2026-12-09T12:00:00'),
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it(`GIVEN a Wednesday, 2026-12-09
    WHEN the week view shows it
    THEN its week shows as 7 columns, Monday to Sunday, each headed by day name and date`, async () => {
    const store = await IndexedDbEventStore.open();

    showWeek(store, '2026-12-09');

    const columns = await screen.findAllByRole('region');
    expect(
      columns.map((day) => within(day).getByRole('heading').textContent),
    ).toEqual([
      'Mon 7 Dec',
      'Tue 8 Dec',
      'Wed 9 Dec',
      'Thu 10 Dec',
      'Fri 11 Dec',
      'Sat 12 Dec',
      'Sun 13 Dec',
    ]);
  });

  it(`GIVEN events on Monday and Sunday, and a holiday on Friday
    WHEN the week view shows 2026-12-09
    THEN each card shows in its own day's column, the holiday is marked, and an empty day shows its column with no cards`, async () => {
    const store = await IndexedDbEventStore.open();
    await store.add({ title: 'Team lunch', date: '2026-12-07' });
    await store.add({ title: 'Family dinner', date: '2026-12-13' });
    await store.add({
      title: 'Office closed',
      date: '2026-12-11',
      isHoliday: true,
    });

    showWeek(store, '2026-12-09');

    await screen.findByRole('article', { name: 'Team lunch' });
    expect(
      within(column('Mon 7 Dec')).getByRole('article', {
        name: 'Team lunch',
      }),
    ).toBeDefined();
    expect(
      within(column('Sun 13 Dec')).getByRole('article', {
        name: 'Family dinner',
      }),
    ).toBeDefined();
    const holiday = within(column('Fri 11 Dec')).getByRole('article', {
      name: 'Office closed',
    });
    expect(within(holiday).getByText('Holiday')).toBeDefined();
    expect(within(column('Tue 8 Dec')).queryAllByRole('article')).toHaveLength(
      0,
    );
    expect(screen.getAllByRole('article')).toHaveLength(3);
  });

  it(`GIVEN the browser's clock is on Wednesday 2026-12-09
    WHEN the week view shows that week
    THEN only Wednesday's column is marked as today`, async () => {
    const store = await IndexedDbEventStore.open();

    showWeek(store, '2026-12-07');

    const columns = await screen.findAllByRole('region');
    expect(
      columns
        .filter((day) => day.getAttribute('aria-current') === 'date')
        .map((day) => within(day).getByRole('heading').textContent),
    ).toEqual(['Wed 9 Dec']);
  });
});
