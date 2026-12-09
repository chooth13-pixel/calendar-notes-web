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
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventStore } from '../data/event-store';
import { EventStoreContext } from '../hooks/event-store-context';
import { IndexedDbEventStore } from '../data/indexeddb-event-store';
import { EventForm } from './EventForm';

function showAddForm(store: EventStore, onClose: () => void): void {
  // A fresh client per test, so no cache carries over.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <EventStoreContext.Provider value={store}>
        <EventForm date="2026-12-09" onClose={onClose} />
      </EventStoreContext.Provider>
    </QueryClientProvider>,
  );
}

const form = () => screen.getByRole('dialog');

describe('EventForm', () => {
  beforeEach(() => {
    // A fresh database per test, so no test sees another test's events.
    globalThis.indexedDB = new IDBFactory();
  });

  afterEach(() => {
    cleanup();
  });

  it(`GIVEN the add form with an empty title
    WHEN the user saves
    THEN no event is added
    AND the form stays open`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    const add = vi.spyOn(store, 'add');
    const onClose = vi.fn();
    showAddForm(store, onClose);

    // Act
    fireEvent.click(within(form()).getByRole('button', { name: 'Save' }));

    // Assert
    // A save starts a few promise steps after the click, so this waits for them to run before checking that none started.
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
      showAddForm(store, onClose);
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
});
