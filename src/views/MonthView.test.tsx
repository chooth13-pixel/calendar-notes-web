import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventStore } from '../data/event-store';
import { EventStoreContext } from '../hooks/event-store-context';
import { IndexedDbEventStore } from '../data/indexeddb-event-store';
import { MonthView } from './MonthView';

// Shows the router's current address, so a test can see where a link led while the month view stays on screen.
const ShownAddress = () => (
  <output aria-label="Address">{useLocation().pathname}</output>
);

function showMonth(store: EventStore, date: string): void {
  // Reason: a fresh client per test, with no retries, so a failed read shows at once and no cache carries over.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <EventStoreContext.Provider value={store}>
        <MemoryRouter initialEntries={[`/month/${date}`]}>
          <MonthView date={date} />
          <ShownAddress />
        </MemoryRouter>
      </EventStoreContext.Provider>
    </QueryClientProvider>,
  );
}

const cell = (name: string) => screen.getByRole('region', { name });
const address = () => screen.getByRole('status', { name: 'Address' });

describe('MonthView', () => {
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

  it(`GIVEN a date in December 2026, a month starting on a Tuesday
    WHEN the month view shows it
    THEN the grid holds 6 weeks, each starting on Monday, from Mon 30 Nov to Sun 10 Jan
    AND each cell shows its day number`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();

    // Act
    showMonth(store, '2026-12-09');

    // Assert
    await screen.findByRole('region', { name: 'Mon 30 Nov' });
    const names = screen
      .getAllByRole('region')
      .map((day) => day.getAttribute('aria-label'));
    expect(names).toHaveLength(42);
    expect(names[0]).toBe('Mon 30 Nov');
    expect(names[41]).toBe('Sun 10 Jan');
    expect(names.filter((_name, i) => i % 7 === 0)).toEqual([
      'Mon 30 Nov',
      'Mon 7 Dec',
      'Mon 14 Dec',
      'Mon 21 Dec',
      'Mon 28 Dec',
      'Mon 4 Jan',
    ]);
    expect(within(cell('Wed 9 Dec')).getByText('9')).toBeDefined();
  });

  it(`GIVEN 5 events on Wednesday and 3 on Thursday
    WHEN the month view shows December 2026
    THEN Wednesday's cell shows 3 titles, then "+2 more"
    AND Thursday's cell shows all 3 titles and no "more"`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    for (const title of ['One', 'Two', 'Three', 'Four', 'Five']) {
      await store.add({ title, date: '2026-12-09' });
    }
    for (const title of ['Six', 'Seven', 'Eight']) {
      await store.add({ title, date: '2026-12-10' });
    }

    // Act
    showMonth(store, '2026-12-09');

    // Assert
    await screen.findByRole('button', { name: 'Six' });
    expect(within(cell('Wed 9 Dec')).getAllByRole('button')).toHaveLength(3);
    expect(within(cell('Wed 9 Dec')).getByText('+2 more')).toBeDefined();
    expect(within(cell('Thu 10 Dec')).getAllByRole('button')).toHaveLength(3);
    expect(within(cell('Thu 10 Dec')).queryByText(/more/)).toBeNull();
  });

  it(`GIVEN a holiday and an ordinary event on the same day
    WHEN the month view shows December 2026
    THEN only the holiday's entry is marked "Holiday"`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    await store.add({
      title: 'Christmas Day',
      date: '2026-12-25',
      isHoliday: true,
    });
    await store.add({ title: 'Family dinner', date: '2026-12-25' });

    // Act
    showMonth(store, '2026-12-09');

    // Assert
    const entry = async (title: string) =>
      (await screen.findByRole('button', { name: title })).closest('li')!;
    expect(
      within(await entry('Christmas Day')).getByText('Holiday'),
    ).toBeDefined();
    expect(
      within(await entry('Family dinner')).queryByText('Holiday'),
    ).toBeNull();
  });

  it(`GIVEN events on Mon 30 Nov and Sun 10 Jan, the grid's days from the months before and after
    WHEN the month view shows December 2026
    THEN only the cells outside December are dimmed
    AND they still show their events`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    await store.add({ title: 'Grid start', date: '2026-11-30' });
    await store.add({ title: 'Grid end', date: '2027-01-10' });

    // Act
    showMonth(store, '2026-12-09');

    // Assert
    await screen.findByRole('button', { name: 'Grid start' });
    const dimmed = screen
      .getAllByRole('region')
      .filter((day) => day.hasAttribute('data-outside-month'))
      .map((day) => day.getAttribute('aria-label'));
    expect(dimmed).toEqual([
      'Mon 30 Nov',
      'Fri 1 Jan',
      'Sat 2 Jan',
      'Sun 3 Jan',
      'Mon 4 Jan',
      'Tue 5 Jan',
      'Wed 6 Jan',
      'Thu 7 Jan',
      'Fri 8 Jan',
      'Sat 9 Jan',
      'Sun 10 Jan',
    ]);
    expect(
      within(cell('Mon 30 Nov')).getByRole('button', { name: 'Grid start' }),
    ).toBeDefined();
    expect(
      within(cell('Sun 10 Jan')).getByRole('button', { name: 'Grid end' }),
    ).toBeDefined();
  });
  describe('clicks in a cell', () => {
    const form = () => screen.getByRole('dialog');

    it(`GIVEN December 2026
      WHEN the user clicks empty space in Thursday 10 December's cell
      THEN a form opens for adding an event on that day`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      showMonth(store, '2026-12-09');

      // Act
      fireEvent.click(
        await screen.findByRole('region', { name: 'Thu 10 Dec' }),
      );

      // Assert
      expect(
        within(await screen.findByRole('dialog')).getByRole('heading', {
          name: 'New event on Thu 10 Dec',
        }),
      ).toBeDefined();
    });

    it(`GIVEN the add form open on Thursday 10 December, with a title typed in
      WHEN the user saves
      THEN the form closes
      AND the new title shows in that day's cell at once`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      showMonth(store, '2026-12-09');
      fireEvent.click(
        await screen.findByRole('region', { name: 'Thu 10 Dec' }),
      );
      fireEvent.change(
        within(await screen.findByRole('dialog')).getByLabelText('Title'),
        {
          target: { value: 'Dentist' },
        },
      );

      // Act
      fireEvent.click(within(form()).getByRole('button', { name: 'Save' }));

      // Assert
      expect(
        await within(cell('Thu 10 Dec')).findByRole('button', {
          name: 'Dentist',
        }),
      ).toBeDefined();
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it(`GIVEN December 2026, with an event on Wednesday 9 December
      WHEN the user clicks the event's title in its cell
      THEN the edit form opens for that event, not an add form`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      await store.add({ title: 'Team lunch', date: '2026-12-09' });
      showMonth(store, '2026-12-09');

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
      expect(screen.getAllByRole('dialog')).toHaveLength(1);
    });
  });

  it(`GIVEN a regular event the store lists before a holiday on the same day
    WHEN the month view shows December 2026
    THEN that day's cell shows the holiday's entry first`, async () => {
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
    showMonth(store, '2026-12-09');

    // Assert
    await screen.findByRole('button', { name: 'Christmas Day' });
    const entries = within(cell('Fri 25 Dec'))
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label') ?? button.textContent);
    expect(entries.indexOf('Christmas Day')).toBeLessThan(
      entries.indexOf('Team lunch'),
    );
  });

  describe('links to the day view', () => {
    it(`GIVEN December 2026
      WHEN the user clicks Thursday 10 December's day number
      THEN that day opens, and no add form opens`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      showMonth(store, '2026-12-09');

      // Act
      fireEvent.click(await screen.findByRole('link', { name: 'Thu 10 Dec' }));

      // Assert
      expect(address().textContent).toBe('/day/2026-12-10');
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it(`GIVEN 5 events on Wednesday 9 December, so its cell shows "+2 more"
      WHEN the user clicks "+2 more"
      THEN that day opens, and no add form opens`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      for (const title of ['One', 'Two', 'Three', 'Four', 'Five']) {
        await store.add({ title, date: '2026-12-09' });
      }
      showMonth(store, '2026-12-09');

      // Act
      fireEvent.click(
        await within(
          await screen.findByRole('region', { name: 'Wed 9 Dec' }),
        ).findByRole('link', { name: '+2 more' }),
      );

      // Assert
      expect(address().textContent).toBe('/day/2026-12-09');
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it(`GIVEN December 2026, whose grid starts on Monday 30 November
      WHEN the user clicks that day's number
      THEN 30 November opens`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      showMonth(store, '2026-12-09');

      // Act
      fireEvent.click(await screen.findByRole('link', { name: 'Mon 30 Nov' }));

      // Assert
      expect(address().textContent).toBe('/day/2026-11-30');
    });
  });
});
