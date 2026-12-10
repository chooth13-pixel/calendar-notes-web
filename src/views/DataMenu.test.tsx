import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SCHEMA_VERSION } from '../data/event-store';
import { IndexedDbEventStore } from '../data/indexeddb-event-store';
import { EventStoreContext } from '../hooks/event-store-context';
import { DataMenu } from './DataMenu';

describe('DataMenu', () => {
  beforeEach(() => {
    // A fresh database per test, so no test sees another test's events.
    globalThis.indexedDB = new IDBFactory();
    // Only the clock is faked; noon keeps the day the same in any zone.
    vi.useFakeTimers({
      toFake: ['Date'],
      now: new Date('2026-12-10T12:00:00'),
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it(`GIVEN the Data menu is closed
    WHEN Data is clicked
    THEN Export shows in the menu`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    render(
      <EventStoreContext.Provider value={store}>
        <DataMenu download={vi.fn()} />
      </EventStoreContext.Provider>,
    );

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Data' }));

    // Assert
    expect(screen.getByRole('button', { name: 'Export' })).toBeDefined();
  });

  it(`GIVEN two stored events and today is 2026-12-10
    WHEN Export is clicked in the Data menu
    THEN calendar-notes-2026-12-10.json is downloaded with both events and the schema version, and the menu closes`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    await store.add({ title: 'Dentist', date: '2026-12-11' });
    await store.add({
      title: 'Christmas Day',
      date: '2026-12-25',
      isHoliday: true,
    });
    const download = vi.fn();
    render(
      <EventStoreContext.Provider value={store}>
        <DataMenu download={download} />
      </EventStoreContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Data' }));

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Export' }));

    // Assert
    await waitFor(() => expect(download).toHaveBeenCalledOnce());
    const [name, text] = download.mock.calls[0] as [string, string];
    const file = JSON.parse(text) as {
      schemaVersion: string;
      events: { title: string }[];
    };
    expect(name).toBe('calendar-notes-2026-12-10.json');
    expect(file.schemaVersion).toBe(SCHEMA_VERSION);
    expect(file.events.map((event) => event.title).sort()).toEqual([
      'Christmas Day',
      'Dentist',
    ]);
    expect(screen.queryByRole('button', { name: 'Export' })).toBeNull();
  });
});
