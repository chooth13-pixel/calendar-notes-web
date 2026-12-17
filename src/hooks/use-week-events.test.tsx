import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { EventStore } from '../data/event-store';
import { IndexedDbEventStore } from '../data/indexeddb-event-store';
import { EventStoreContext } from './event-store-context';
import { useWeekEventsFor } from './use-week-events';

function loadWeek(store: EventStore, monday: string) {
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
  return renderHook(() => useWeekEventsFor(monday), { wrapper });
}

const titles = (events: { title: string }[] | undefined) =>
  events?.map((event) => event.title).sort();

describe('useWeekEventsFor', () => {
  beforeEach(() => {
    // Reason: a fresh database per test, so no test sees another test's events.
    globalThis.indexedDB = new IDBFactory();
  });

  afterEach(() => {
    cleanup();
  });

  it(`GIVEN events on the week's Monday and Sunday, and on the days just before and after the week
    WHEN the week starting 2026-12-07 is loaded
    THEN each of the 7 days lists only its own events, and an empty day lists none`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    await store.add({ title: 'Team lunch', date: '2026-12-07' });
    await store.add({ title: 'Dentist', date: '2026-12-07' });
    await store.add({ title: 'Family dinner', date: '2026-12-13' });
    await store.add({ title: 'Day before', date: '2026-12-06' });
    await store.add({ title: 'Day after', date: '2026-12-14' });

    // Act
    const { result } = loadWeek(store, '2026-12-07');

    // Assert
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const week = result.current.data;
    expect(Object.keys(week ?? {})).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ]);
    expect(titles(week?.['2026-12-07'])).toEqual(['Dentist', 'Team lunch']);
    expect(titles(week?.['2026-12-13'])).toEqual(['Family dinner']);
    expect(week?.['2026-12-09']).toEqual([]);
  });
});
