import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { EventStore } from '../data/event-store';
import { EventStoreContext } from '../hooks/event-store-context';
import { IndexedDbEventStore } from '../data/indexeddb-event-store';
import { DayView } from './DayView';

function showDay(store: EventStore, date: string): void {
  // A fresh client per test, with no retries, so a failed read shows at once and no cache carries over.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <EventStoreContext.Provider value={store}>
        <DayView date={date} />
      </EventStoreContext.Provider>
    </QueryClientProvider>,
  );
}

describe('DayView', () => {
  beforeEach(() => {
    // A fresh database per test, so no test sees another test's events.
    globalThis.indexedDB = new IDBFactory();
  });

  afterEach(() => {
    cleanup();
  });

  it(`GIVEN events on the shown day and on the next day
    WHEN the day view shows 2026-12-07
    THEN one column holds a card for each of that day's events, and none for the next day's`, async () => {
    const store = await IndexedDbEventStore.open();
    await store.add({ title: 'Team lunch', date: '2026-12-07' });
    await store.add({ title: 'Dentist', date: '2026-12-07' });
    await store.add({ title: 'Gym', date: '2026-12-08' });

    showDay(store, '2026-12-07');

    const column = await screen.findByRole('list');
    expect(
      await within(column).findByRole('article', { name: 'Team lunch' }),
    ).toBeDefined();
    expect(
      within(column).getByRole('article', { name: 'Dentist' }),
    ).toBeDefined();
    expect(screen.queryByRole('article', { name: 'Gym' })).toBeNull();
    expect(screen.getAllByRole('list')).toHaveLength(1);
  });

  it(`GIVEN no events on the shown day
    WHEN the day view shows 2026-12-07
    THEN its column still shows, with no cards`, async () => {
    const store = await IndexedDbEventStore.open();
    await store.add({ title: 'Gym', date: '2026-12-08' });

    showDay(store, '2026-12-07');

    const column = await screen.findByRole('list');
    expect(within(column).queryAllByRole('article')).toHaveLength(0);
  });

  it(`GIVEN the toolbar already shows the full date as the page's heading
    WHEN the day view shows 2026-12-09
    THEN its column is headed by the short day name and date, like the week's columns`, async () => {
    const store = await IndexedDbEventStore.open();

    showDay(store, '2026-12-09');

    expect(
      await screen.findByRole('region', { name: 'Wed 9 Dec' }),
    ).toBeDefined();
  });
});
