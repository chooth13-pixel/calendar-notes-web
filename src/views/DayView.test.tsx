import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventStore } from '../data/event-store';
import { EventStoreContext } from '../hooks/event-store-context';
import { IndexedDbEventStore } from '../data/indexeddb-event-store';
import { DayView } from './DayView';

function showDay(store: EventStore, date: string): void {
  // Reason: a fresh client per test, with no retries, so a failed read shows at once and no cache carries over.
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
    // Reason: a fresh database per test, so no test sees another test's events.
    globalThis.indexedDB = new IDBFactory();
  });

  afterEach(() => {
    cleanup();
  });

  it(`GIVEN events on the shown day and on the next day
    WHEN the day view shows 2026-12-07
    THEN one column holds a card for each of that day's events, and none for the next day's`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    await store.add({ title: 'Team lunch', date: '2026-12-07' });
    await store.add({ title: 'Dentist', date: '2026-12-07' });
    await store.add({ title: 'Gym', date: '2026-12-08' });

    // Act
    showDay(store, '2026-12-07');

    // Assert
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
    // Arrange
    const store = await IndexedDbEventStore.open();
    await store.add({ title: 'Gym', date: '2026-12-08' });

    // Act
    showDay(store, '2026-12-07');

    // Assert
    const column = await screen.findByRole('list');
    expect(within(column).queryAllByRole('article')).toHaveLength(0);
  });

  it(`GIVEN the toolbar already shows the full date as the page's heading
    WHEN the day view shows 2026-12-09
    THEN its column is headed by the short day name and date, like the week's columns`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();

    // Act
    showDay(store, '2026-12-09');

    // Assert
    expect(
      await screen.findByRole('region', { name: 'Wed 9 Dec' }),
    ).toBeDefined();
  });

  describe('adding an event', () => {
    it(`GIVEN the day view of 2026-12-07
      WHEN the user clicks empty space in its column
      THEN a form opens for adding an event on that day`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      showDay(store, '2026-12-07');

      // Act
      fireEvent.click(await screen.findByRole('region', { name: 'Mon 7 Dec' }));

      // Assert
      expect(
        within(await screen.findByRole('dialog')).getByRole('heading', {
          name: 'New event on Mon 7 Dec',
        }),
      ).toBeDefined();
    });

    it(`GIVEN the day view of 2026-12-07, with an event on that day
      WHEN the user clicks the event's card
      THEN no add form opens`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      await store.add({ title: 'Team lunch', date: '2026-12-07' });
      showDay(store, '2026-12-07');

      // Act
      fireEvent.click(
        await screen.findByRole('article', { name: 'Team lunch' }),
      );

      // Assert
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it(`GIVEN the add form open on the day view of 2026-12-07, with a title typed in
      WHEN the user saves
      THEN the form closes
      AND the new event shows in the day's column at once`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      showDay(store, '2026-12-07');
      fireEvent.click(await screen.findByRole('region', { name: 'Mon 7 Dec' }));
      const form = await screen.findByRole('dialog');
      fireEvent.change(within(form).getByLabelText('Title'), {
        target: { value: 'Dentist' },
      });

      // Act
      fireEvent.click(within(form).getByRole('button', { name: 'Save' }));

      // Assert
      expect(
        await screen.findByRole('article', { name: 'Dentist' }),
      ).toBeDefined();
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  describe('editing an event', () => {
    it(`GIVEN the day view of 2026-12-07, with an event on that day
      WHEN the user clicks the event's card
      THEN the edit form opens for that event`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      await store.add({ title: 'Team lunch', date: '2026-12-07' });
      showDay(store, '2026-12-07');

      // Act
      fireEvent.click(
        await screen.findByRole('button', { name: 'Team lunch' }),
      );

      // Assert
      const opened = await screen.findByRole('dialog');
      expect(
        within(opened).getByRole('heading', { name: 'Edit event' }),
      ).toBeDefined();
      expect(
        (within(opened).getByLabelText('Title') as HTMLInputElement).value,
      ).toBe('Team lunch');
    });
  });

  describe('deleting an event', () => {
    it(`GIVEN the day view of 2026-12-07, with two events on that day
      WHEN the user deletes one through its edit form
      THEN the form closes
      AND only that card is gone at once`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      await store.add({ title: 'Dentist', date: '2026-12-07' });
      await store.add({ title: 'Team lunch', date: '2026-12-07' });
      showDay(store, '2026-12-07');
      fireEvent.click(await screen.findByRole('button', { name: 'Dentist' }));
      const form = await screen.findByRole('dialog');
      fireEvent.click(within(form).getByRole('button', { name: 'Delete' }));

      // Act
      fireEvent.click(within(form).getByRole('button', { name: 'Delete' }));

      // Assert
      await waitFor(() =>
        expect(screen.queryByRole('article', { name: 'Dentist' })).toBeNull(),
      );
      expect(screen.getByRole('article', { name: 'Team lunch' })).toBeDefined();
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  it(`GIVEN a regular event the store lists before a holiday on the shown day
    WHEN the day view shows 2026-12-25
    THEN the holiday's card comes first`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    const lunch = await store.add({ title: 'Team lunch', date: '2026-12-25' });
    const christmas = await store.add({
      title: 'Christmas Day',
      date: '2026-12-25',
      isHoliday: true,
    });
    // Reason: the store's own order follows random ids, so the test fixes it to put the regular event first.
    vi.spyOn(store, 'list').mockResolvedValue([lunch, christmas]);

    // Act
    showDay(store, '2026-12-25');

    // Assert
    await screen.findByRole('article', { name: 'Christmas Day' });
    const cards = within(screen.getByRole('list')).getAllByRole('article');
    expect(cards).toHaveLength(2);
    expect(within(cards[0]!).getByText('Christmas Day')).toBeDefined();
    expect(within(cards[1]!).getByText('Team lunch')).toBeDefined();
  });
});
