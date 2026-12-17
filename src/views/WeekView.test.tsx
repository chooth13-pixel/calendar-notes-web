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
import { WeekView } from './WeekView';

function showWeek(store: EventStore, date: string): void {
  // Reason: a fresh client per test, with no retries, so a failed read shows at once and no cache carries over.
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
    // Reason: a fresh database per test, so no test sees another test's events.
    globalThis.indexedDB = new IDBFactory();
    // Reason: only the clock is faked, so TanStack Query's own timers still run; noon keeps the day the same in any zone.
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
    // Arrange
    const store = await IndexedDbEventStore.open();

    // Act
    showWeek(store, '2026-12-09');

    // Assert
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
    // Arrange
    const store = await IndexedDbEventStore.open();
    await store.add({ title: 'Team lunch', date: '2026-12-07' });
    await store.add({ title: 'Family dinner', date: '2026-12-13' });
    await store.add({
      title: 'Office closed',
      date: '2026-12-11',
      isHoliday: true,
    });

    // Act
    showWeek(store, '2026-12-09');

    // Assert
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
    // Arrange
    const store = await IndexedDbEventStore.open();

    // Act
    showWeek(store, '2026-12-07');

    // Assert
    const columns = await screen.findAllByRole('region');
    expect(
      columns
        .filter((day) => day.getAttribute('aria-current') === 'date')
        .map((day) => within(day).getByRole('heading').textContent),
    ).toEqual(['Wed 9 Dec']);
  });

  describe('adding an event', () => {
    const form = () => screen.getByRole('dialog');
    const field = (name: string) => within(form()).getByLabelText(name);
    const save = () =>
      fireEvent.click(within(form()).getByRole('button', { name: 'Save' }));

    async function openAddFormOn(day: string): Promise<void> {
      fireEvent.click(await screen.findByRole('region', { name: day }));
      await screen.findByRole('dialog');
    }

    it(`GIVEN the week of 2026-12-09
      WHEN the user clicks empty space in Wednesday's column
      THEN a form opens for adding an event on Wednesday`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      showWeek(store, '2026-12-09');

      // Act
      fireEvent.click(await screen.findByRole('region', { name: 'Wed 9 Dec' }));

      // Assert
      expect(
        within(await screen.findByRole('dialog')).getByRole('heading', {
          name: 'New event on Wed 9 Dec',
        }),
      ).toBeDefined();
    });

    it(`GIVEN the week of 2026-12-09, with an event on Wednesday
      WHEN the user clicks the event's card
      THEN no add form opens`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      await store.add({ title: 'Team lunch', date: '2026-12-09' });
      showWeek(store, '2026-12-09');

      // Act
      fireEvent.click(
        await screen.findByRole('article', { name: 'Team lunch' }),
      );

      // Assert
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it(`GIVEN the add form open on Wednesday, with a title typed in
      WHEN the user saves
      THEN the form closes
      AND the new event shows in Wednesday's column at once`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      showWeek(store, '2026-12-09');
      await openAddFormOn('Wed 9 Dec');
      fireEvent.change(field('Title'), { target: { value: 'Dentist' } });

      // Act
      save();

      // Assert
      expect(
        await within(column('Wed 9 Dec')).findByRole('article', {
          name: 'Dentist',
        }),
      ).toBeDefined();
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it(`GIVEN the add form open on Friday, with a title typed in and Holiday ticked
      WHEN the user saves
      THEN the new event's card in Friday's column is marked "Holiday"`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      showWeek(store, '2026-12-09');
      await openAddFormOn('Fri 11 Dec');
      fireEvent.change(field('Title'), { target: { value: 'Office closed' } });
      fireEvent.click(field('Holiday'));

      // Act
      save();

      // Assert
      const card = await within(column('Fri 11 Dec')).findByRole('article', {
        name: 'Office closed',
      });
      expect(within(card).getByText('Holiday')).toBeDefined();
    });

    it(`GIVEN the add form open on Monday, with a title, notes and Blue picked
      WHEN the user saves
      THEN the new event keeps the notes
      AND its card shows a blue strip`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      showWeek(store, '2026-12-09');
      await openAddFormOn('Mon 7 Dec');
      fireEvent.change(field('Title'), { target: { value: 'Team lunch' } });
      fireEvent.change(field('Notes'), {
        target: { value: 'Book a table for six' },
      });
      fireEvent.click(field('Blue'));

      // Act
      save();

      // Assert
      const card = await within(column('Mon 7 Dec')).findByRole('article', {
        name: 'Team lunch',
      });
      expect(card.style.borderLeftColor).toBe('rgb(37, 99, 235)');
      const [saved] = await store.list();
      expect(saved.notes).toBe('Book a table for six');
    });
  });

  describe('editing an event', () => {
    const form = () => screen.getByRole('dialog');
    const edit = async (title: string) =>
      fireEvent.click(await screen.findByRole('button', { name: title }));

    it(`GIVEN the week of 2026-12-09, with an event on Wednesday
      WHEN the user clicks the event's card
      THEN the edit form opens for that event`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      await store.add({ title: 'Team lunch', date: '2026-12-09' });
      showWeek(store, '2026-12-09');

      // Act
      await edit('Team lunch');

      // Assert
      const opened = await screen.findByRole('dialog');
      expect(
        within(opened).getByRole('heading', { name: 'Edit event' }),
      ).toBeDefined();
      expect(
        (within(opened).getByLabelText('Title') as HTMLInputElement).value,
      ).toBe('Team lunch');
    });

    it(`GIVEN the edit form open for Wednesday's event, with its title changed
      WHEN the user saves
      THEN the form closes
      AND the card in Wednesday's column shows the new title at once`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      await store.add({ title: 'Dentist', date: '2026-12-09' });
      showWeek(store, '2026-12-09');
      await edit('Dentist');
      fireEvent.change(within(form()).getByLabelText('Title'), {
        target: { value: 'Doctor' },
      });

      // Act
      fireEvent.click(within(form()).getByRole('button', { name: 'Save' }));

      // Assert
      expect(
        await within(column('Wed 9 Dec')).findByRole('article', {
          name: 'Doctor',
        }),
      ).toBeDefined();
      expect(screen.queryByRole('article', { name: 'Dentist' })).toBeNull();
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it(`GIVEN an event whose title was changed through the edit form
      WHEN the week view shows again with nothing cached, as after a reload
      THEN the card shows the new title`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      await store.add({ title: 'Dentist', date: '2026-12-09' });
      showWeek(store, '2026-12-09');
      await edit('Dentist');
      fireEvent.change(within(form()).getByLabelText('Title'), {
        target: { value: 'Doctor' },
      });
      fireEvent.click(within(form()).getByRole('button', { name: 'Save' }));
      await screen.findByRole('article', { name: 'Doctor' });
      cleanup();

      // Act
      showWeek(await IndexedDbEventStore.open(), '2026-12-09');

      // Assert
      expect(
        await within(
          await screen.findByRole('region', { name: 'Wed 9 Dec' }),
        ).findByRole('article', {
          name: 'Doctor',
        }),
      ).toBeDefined();
    });
  });

  describe('deleting an event', () => {
    const form = () => screen.getByRole('dialog');
    const deleteThroughForm = async (title: string) => {
      fireEvent.click(await screen.findByRole('button', { name: title }));
      fireEvent.click(
        within(await screen.findByRole('dialog')).getByRole('button', {
          name: 'Delete',
        }),
      );
      fireEvent.click(within(form()).getByRole('button', { name: 'Delete' }));
    };

    it(`GIVEN the week of 2026-12-09, with two events on Wednesday
      WHEN the user deletes one through its edit form
      THEN the form closes
      AND only that card is gone from Wednesday's column at once`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      await store.add({ title: 'Dentist', date: '2026-12-09' });
      await store.add({ title: 'Team lunch', date: '2026-12-09' });
      showWeek(store, '2026-12-09');

      // Act
      await deleteThroughForm('Dentist');

      // Assert
      await waitFor(() =>
        expect(screen.queryByRole('article', { name: 'Dentist' })).toBeNull(),
      );
      expect(
        within(column('Wed 9 Dec')).getByRole('article', {
          name: 'Team lunch',
        }),
      ).toBeDefined();
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  it(`GIVEN a regular event the store lists before a holiday on Friday
    WHEN the week view shows 2026-12-25
    THEN Friday's column shows the holiday's card first`, async () => {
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
    showWeek(store, '2026-12-25');

    // Assert
    await screen.findByRole('article', { name: 'Christmas Day' });
    const cards = within(column('Fri 25 Dec')).getAllByRole('article');
    expect(cards).toHaveLength(2);
    expect(within(cards[0]!).getByText('Christmas Day')).toBeDefined();
    expect(within(cards[1]!).getByText('Team lunch')).toBeDefined();
  });
});
