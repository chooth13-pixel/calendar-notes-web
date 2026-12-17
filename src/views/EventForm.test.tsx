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
import type { CalendarEvent, EventStore } from '../data/event-store';
import { EventStoreContext } from '../hooks/event-store-context';
import { IndexedDbEventStore } from '../data/indexeddb-event-store';
import { EventForm } from './EventForm';

function showForm(
  store: EventStore,
  onClose: () => void,
  event?: CalendarEvent,
): void {
  // Reason: a fresh client per test, so no cache carries over.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <EventStoreContext.Provider value={store}>
        <EventForm date="2026-12-09" event={event} onClose={onClose} />
      </EventStoreContext.Provider>
    </QueryClientProvider>,
  );
}

const form = () => screen.getByRole('dialog');

describe('EventForm', () => {
  beforeEach(() => {
    // Reason: a fresh database per test, so no test sees another test's events.
    globalThis.indexedDB = new IDBFactory();
  });

  afterEach(() => {
    cleanup();
  });

  it(`GIVEN a click on Wednesday 9 December
    WHEN the add form opens
    THEN its heading names Wed 9 Dec
    AND it has no Date field`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();

    // Act
    showForm(store, vi.fn());

    // Assert
    expect(
      within(form()).getByRole('heading', { name: 'New event on Wed 9 Dec' }),
    ).toBeDefined();
    expect(within(form()).queryByLabelText('Date')).toBeNull();
  });

  it(`GIVEN the add form with an empty title
    WHEN the user saves
    THEN no event is added
    AND the form stays open`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    const add = vi.spyOn(store, 'add');
    const onClose = vi.fn();
    showForm(store, onClose);

    // Act
    fireEvent.click(within(form()).getByRole('button', { name: 'Save' }));

    // Assert
    // Reason: a save starts a few promise steps after the click, so this waits for them to run before checking that none started.
    await new Promise((resolve) => setTimeout(resolve));
    expect(add).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it.each([
    [
      'clicks Cancel',
      () => fireEvent.click(screen.getByRole('button', { name: 'Cancel' })),
    ],
    ['presses Escape', () => fireEvent.keyDown(form(), { key: 'Escape' })],
  ])(
    `GIVEN the add form with a title typed in
    WHEN the user %s
    THEN the form closes
    AND no event is added`,
    async (_, closeTheForm) => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      const add = vi.spyOn(store, 'add');
      const onClose = vi.fn();
      showForm(store, onClose);
      fireEvent.change(within(form()).getByLabelText('Title'), {
        target: { value: 'Dentist' },
      });

      // Act
      closeTheForm();

      // Assert
      expect(onClose).toHaveBeenCalledOnce();
      await new Promise((resolve) => setTimeout(resolve));
      expect(add).not.toHaveBeenCalled();
    },
  );

  describe('editing an event', () => {
    const field = (name: string) =>
      within(form()).getByLabelText(name) as HTMLInputElement;
    const save = () =>
      fireEvent.click(within(form()).getByRole('button', { name: 'Save' }));

    it(`GIVEN a holiday with notes and a blue strip
      WHEN its edit form opens
      THEN the title, notes, colour and holiday tick are filled in from the event`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      const event = await store.add({
        title: 'Office closed',
        date: '2026-12-09',
        notes: 'Back on Monday',
        color: '#2563eb',
        isHoliday: true,
      });

      // Act
      showForm(store, vi.fn(), event);

      // Assert
      expect(
        within(form()).getByRole('heading', { name: 'Edit event' }),
      ).toBeDefined();
      expect(field('Title').value).toBe('Office closed');
      expect(field('Notes').value).toBe('Back on Monday');
      expect(field('Blue').checked).toBe(true);
      expect(field('Holiday').checked).toBe(true);
    });

    it(`GIVEN an event on Wednesday 9 December
      WHEN its edit form opens
      THEN the Date field shows 9 December`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      const event = await store.add({ title: 'Dentist', date: '2026-12-09' });

      // Act
      showForm(store, vi.fn(), event);

      // Assert
      expect(field('Date').value).toBe('2026-12-09');
    });

    it(`GIVEN the edit form for a blue holiday with notes on 9 December, with the Date changed to 11 December
      WHEN the user saves
      THEN the saved event is on 11 December
      AND its title, notes, colour and holiday mark are unchanged`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      const event = await store.add({
        title: 'Office closed',
        date: '2026-12-09',
        notes: 'Back on Monday',
        color: '#2563eb',
        isHoliday: true,
      });
      const onClose = vi.fn();
      showForm(store, onClose, event);
      fireEvent.change(field('Date'), { target: { value: '2026-12-11' } });

      // Act
      save();

      // Assert
      await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
      expect(await store.get(event.id)).toMatchObject({
        title: 'Office closed',
        date: '2026-12-11',
        notes: 'Back on Monday',
        color: '#2563eb',
        isHoliday: true,
      });
    });

    it(`GIVEN the edit form for an event on 9 December, with only its title changed
      WHEN the user saves
      THEN the saved event is still on 9 December`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      const event = await store.add({ title: 'Dentist', date: '2026-12-09' });
      const onClose = vi.fn();
      showForm(store, onClose, event);
      fireEvent.change(field('Title'), { target: { value: 'Doctor' } });

      // Act
      save();

      // Assert
      await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
      expect((await store.get(event.id))?.date).toBe('2026-12-09');
    });

    it(`GIVEN the edit form for an event, with the Date cleared
      WHEN the user saves
      THEN the event is unchanged
      AND the form stays open`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      const event = await store.add({ title: 'Dentist', date: '2026-12-09' });
      const update = vi.spyOn(store, 'update');
      const onClose = vi.fn();
      showForm(store, onClose, event);
      fireEvent.change(field('Date'), { target: { value: '' } });

      // Act
      save();

      // Assert
      await new Promise((resolve) => setTimeout(resolve));
      expect(update).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
      expect(await store.get(event.id)).toEqual(event);
    });

    it.each([
      ['an ordinary event', false, true],
      ['a holiday', true, false],
    ])(
      `GIVEN the edit form for %s
      WHEN the user clicks Holiday and saves
      THEN the saved event's holiday mark flips`,
      async (_, wasHoliday, isHoliday) => {
        // Arrange
        const store = await IndexedDbEventStore.open();
        const event = await store.add({
          title: 'Office closed',
          date: '2026-12-09',
          isHoliday: wasHoliday,
        });
        const onClose = vi.fn();
        showForm(store, onClose, event);
        fireEvent.click(field('Holiday'));

        // Act
        save();

        // Assert
        await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
        expect((await store.get(event.id))?.isHoliday).toBe(isHoliday);
      },
    );

    it(`GIVEN the edit form for an event with notes and a blue strip, with the notes cleared and No color picked
      WHEN the user saves
      THEN the saved event has no notes
      AND no colour`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      const event = await store.add({
        title: 'Team lunch',
        date: '2026-12-09',
        notes: 'Book a table',
        color: '#2563eb',
      });
      const onClose = vi.fn();
      showForm(store, onClose, event);
      fireEvent.change(field('Notes'), { target: { value: '' } });
      fireEvent.click(field('No color'));

      // Act
      save();

      // Assert
      await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
      const saved = await store.get(event.id);
      expect(saved?.notes).toBeUndefined();
      expect(saved?.color).toBeUndefined();
    });

    it.each([
      [
        'clicks Cancel',
        () => fireEvent.click(screen.getByRole('button', { name: 'Cancel' })),
      ],
      ['presses Escape', () => fireEvent.keyDown(form(), { key: 'Escape' })],
    ])(
      `GIVEN the edit form for an event, with its title changed
      WHEN the user %s
      THEN the form closes
      AND the event is unchanged`,
      async (_, closeTheForm) => {
        // Arrange
        const store = await IndexedDbEventStore.open();
        const event = await store.add({ title: 'Dentist', date: '2026-12-09' });
        const update = vi.spyOn(store, 'update');
        const onClose = vi.fn();
        showForm(store, onClose, event);
        fireEvent.change(field('Title'), { target: { value: 'Doctor' } });

        // Act
        closeTheForm();

        // Assert
        expect(onClose).toHaveBeenCalledOnce();
        await new Promise((resolve) => setTimeout(resolve));
        expect(update).not.toHaveBeenCalled();
        expect(await store.get(event.id)).toEqual(event);
      },
    );
  });

  describe('deleting an event', () => {
    const button = (name: string) =>
      within(form()).getByRole('button', { name });

    it(`GIVEN the add form
      WHEN it opens
      THEN it has no Delete button`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();

      // Act
      showForm(store, vi.fn());

      // Assert
      expect(
        within(form()).queryByRole('button', { name: 'Delete' }),
      ).toBeNull();
    });

    it(`GIVEN an event
      WHEN its edit form opens
      THEN it has a Delete button`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      const event = await store.add({ title: 'Dentist', date: '2026-12-09' });

      // Act
      showForm(store, vi.fn(), event);

      // Assert
      expect(button('Delete')).toBeDefined();
    });

    it(`GIVEN the edit form for an event
      WHEN the user clicks Delete
      THEN the form asks "Delete this event?"
      AND the event is not removed yet`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      const event = await store.add({ title: 'Dentist', date: '2026-12-09' });
      const remove = vi.spyOn(store, 'delete');
      showForm(store, vi.fn(), event);

      // Act
      fireEvent.click(button('Delete'));

      // Assert
      expect(within(form()).getByText('Delete this event?')).toBeDefined();
      await new Promise((resolve) => setTimeout(resolve));
      expect(remove).not.toHaveBeenCalled();
      expect(await store.get(event.id)).toEqual(event);
    });

    it(`GIVEN the edit form asking "Delete this event?"
      WHEN the user clicks Keep
      THEN the form shows Save again and stays open
      AND the event is unchanged`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      const event = await store.add({ title: 'Dentist', date: '2026-12-09' });
      const remove = vi.spyOn(store, 'delete');
      const onClose = vi.fn();
      showForm(store, onClose, event);
      fireEvent.click(button('Delete'));

      // Act
      fireEvent.click(button('Keep'));

      // Assert
      expect(button('Save')).toBeDefined();
      expect(within(form()).queryByText('Delete this event?')).toBeNull();
      expect(onClose).not.toHaveBeenCalled();
      await new Promise((resolve) => setTimeout(resolve));
      expect(remove).not.toHaveBeenCalled();
      expect(await store.get(event.id)).toEqual(event);
    });

    it(`GIVEN the edit form asking "Delete this event?"
      WHEN the user clicks Delete
      THEN the event is removed
      AND the form closes`, async () => {
      // Arrange
      const store = await IndexedDbEventStore.open();
      const event = await store.add({ title: 'Dentist', date: '2026-12-09' });
      const onClose = vi.fn();
      showForm(store, onClose, event);
      fireEvent.click(button('Delete'));

      // Act
      fireEvent.click(button('Delete'));

      // Assert
      await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
      expect(await store.get(event.id)).toBeUndefined();
    });
  });
});
