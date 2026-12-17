import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { EventStore } from '../data/event-store';
import { IndexedDbEventStore } from '../data/indexeddb-event-store';
import { EventStoreContext } from './event-store-context';
import { useMonthEventsFor } from './use-month-events';

function loadMonth(store: EventStore, date: string) {
  // Reason: a fresh client per test, with no retries, so a failed read shows at once and no cache carries over.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <EventStoreContext.Provider value={store}>
        {children}
      </EventStoreContext.Provider>
    </QueryClientProvider>
  );
  return renderHook(() => useMonthEventsFor(date), { wrapper });
}

const titles = (events: { title: string }[] | undefined) =>
  events?.map((event) => event.title).sort();

describe('useMonthEventsFor', () => {
  beforeEach(() => {
    // Reason: a fresh database per test, so no test sees another test's events.
    globalThis.indexedDB = new IDBFactory();
  });

  afterEach(() => {
    cleanup();
  });

  it(`GIVEN events on the grid's first and last days, inside the month, and on the days just before and after the grid
    WHEN the month holding 2026-12-09 is loaded
    THEN its 42 days, from 2026-11-30 to 2027-01-10, each list only their own events, and an empty day lists none`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    await store.add({ title: 'Grid start', date: '2026-11-30' });
    await store.add({ title: 'Team lunch', date: '2026-12-09' });
    await store.add({ title: 'Dentist', date: '2026-12-09' });
    await store.add({ title: 'Grid end', date: '2027-01-10' });
    await store.add({ title: 'Day before', date: '2026-11-29' });
    await store.add({ title: 'Day after', date: '2027-01-11' });

    // Act
    const { result } = loadMonth(store, '2026-12-09');

    // Assert
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const days = Object.keys(result.current.data ?? {});
    expect(days).toHaveLength(42);
    expect(days[0]).toBe('2026-11-30');
    expect(days[41]).toBe('2027-01-10');
    const month = result.current.data;
    expect(titles(month?.['2026-11-30'])).toEqual(['Grid start']);
    expect(titles(month?.['2026-12-09'])).toEqual(['Dentist', 'Team lunch']);
    expect(titles(month?.['2027-01-10'])).toEqual(['Grid end']);
    expect(month?.['2026-12-10']).toEqual([]);
  });
});
