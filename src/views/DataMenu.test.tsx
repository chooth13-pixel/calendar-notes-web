import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventStore } from '../data/event-store';
import { SCHEMA_VERSION } from '../data/event-store';
import { IndexedDbEventStore } from '../data/indexeddb-event-store';
import { EventStoreContext } from '../hooks/event-store-context';
import { DataMenu } from './DataMenu';
import { DayView } from './DayView';
import { NoticeBanner, NoticeProvider } from './NoticeBanner';

// Reason: a fresh query client per test, so no cache carries over.
const renderMenu = (store: EventStore, download = vi.fn()) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EventStoreContext.Provider value={store}>
        <NoticeProvider>
          <NoticeBanner />
          <DataMenu download={download} />
        </NoticeProvider>
      </EventStoreContext.Provider>
    </QueryClientProvider>,
  );

const exportFileWith = (titles: string[]) =>
  new File(
    [
      JSON.stringify({
        schemaVersion: SCHEMA_VERSION,
        exportedAt: '2026-12-09T08:00:00.000Z',
        events: titles.map((title, index) => ({
          id: `imported-${index + 1}`,
          title,
          date: '2026-12-20',
          isHoliday: false,
          createdAt: '2026-12-01T08:00:00.000Z',
          updatedAt: '2026-12-01T08:00:00.000Z',
        })),
      }),
    ],
    'calendar-notes-2026-12-09.json',
    { type: 'application/json' },
  );

const notAnExport = () =>
  new File(['not json {'], 'notes.json', { type: 'application/json' });

const chooseImportFile = (file: File) =>
  fireEvent.change(screen.getByLabelText('Import file'), {
    target: { files: [file] },
  });

describe('DataMenu', () => {
  beforeEach(() => {
    // Reason: a fresh database per test, so no test sees another test's events.
    globalThis.indexedDB = new IDBFactory();
    // Reason: only the clock is faked; noon keeps the day the same in any zone.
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
    renderMenu(store);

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
    renderMenu(store, download);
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

  it(`GIVEN two stored events
    AND Import is clicked in the Data menu
    WHEN an export file holding three events is chosen
    THEN a dialog asks to replace the 2 stored events with the 3 in the file
    AND offers Replace and Cancel`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    await store.add({ title: 'Dentist', date: '2026-12-11' });
    await store.add({ title: 'Gym', date: '2026-12-12' });
    renderMenu(store);
    fireEvent.click(screen.getByRole('button', { name: 'Data' }));
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));

    // Act
    fireEvent.change(screen.getByLabelText('Import file'), {
      target: { files: [exportFileWith(['Lunch', 'Dinner', 'Party'])] },
    });

    // Assert
    const dialog = await screen.findByRole('dialog');
    // Reason: compared as the page shows it, with runs of spaces and line breaks as one space.
    const shown = dialog.textContent?.replace(/\s+/g, ' ');
    expect(shown).toMatch(/2 events.*3 events/);
    expect(screen.getByRole('button', { name: 'Replace' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDefined();
  });

  it(`GIVEN two stored events
    AND an export file holding three events was chosen for import
    WHEN Cancel is clicked in the dialog
    THEN the dialog closes
    AND the two stored events are unchanged`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    await store.add({ title: 'Dentist', date: '2026-12-11' });
    await store.add({ title: 'Gym', date: '2026-12-12' });
    const before = await store.list();
    renderMenu(store);
    fireEvent.click(screen.getByRole('button', { name: 'Data' }));
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    fireEvent.change(screen.getByLabelText('Import file'), {
      target: { files: [exportFileWith(['Lunch', 'Dinner', 'Party'])] },
    });
    await screen.findByRole('dialog');

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    // Assert
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await store.list()).toEqual(before);
  });

  it(`GIVEN the Day view of 2026-12-20 showing a stored Dentist event
    AND an export file holding Lunch, Dinner and Party on that day was chosen for import
    WHEN Replace is clicked in the dialog
    THEN the dialog closes
    AND the Day view shows Lunch, Dinner and Party without Dentist`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    await store.add({ title: 'Dentist', date: '2026-12-20' });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <EventStoreContext.Provider value={store}>
          <NoticeProvider>
            <DataMenu download={vi.fn()} />
            <DayView date="2026-12-20" />
          </NoticeProvider>
        </EventStoreContext.Provider>
      </QueryClientProvider>,
    );
    await screen.findByText('Dentist');
    fireEvent.click(screen.getByRole('button', { name: 'Data' }));
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    fireEvent.change(screen.getByLabelText('Import file'), {
      target: { files: [exportFileWith(['Lunch', 'Dinner', 'Party'])] },
    });
    await screen.findByRole('dialog');

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Replace' }));

    // Assert
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await screen.findByText('Lunch')).toBeDefined();
    expect(screen.getByText('Dinner')).toBeDefined();
    expect(screen.getByText('Party')).toBeDefined();
    expect(screen.queryByText('Dentist')).toBeNull();
  });

  it(`GIVEN two stored events
    AND Import is clicked in the Data menu
    WHEN a file that is not a Calendar Notes export is chosen
    THEN the notice banner says the file isn't a Calendar Notes export
    AND no dialog opens
    AND the two stored events are unchanged`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    await store.add({ title: 'Dentist', date: '2026-12-11' });
    await store.add({ title: 'Gym', date: '2026-12-12' });
    const before = await store.list();
    renderMenu(store);
    fireEvent.click(screen.getByRole('button', { name: 'Data' }));
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));

    // Act
    chooseImportFile(notAnExport());

    // Assert
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/isn't a Calendar Notes export/);
    // Reason: only the banner has a Close notice button, so this tells it from a message under the menu.
    expect(
      within(alert).getByRole('button', { name: 'Close notice' }),
    ).toBeDefined();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(await store.list()).toEqual(before);
  });

  it(`GIVEN the notice banner shows a bad import file's error
    WHEN another file is chosen for import
    THEN the banner hides right away, before the file is read`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    renderMenu(store);
    fireEvent.click(screen.getByRole('button', { name: 'Data' }));
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    chooseImportFile(notAnExport());
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Data' }));
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));

    // Act
    chooseImportFile(notAnExport());

    // Assert
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it(`GIVEN the notice banner shows a bad import file's error
    WHEN an export file is chosen for import
    THEN the Replace dialog opens
    AND no banner shows`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    renderMenu(store);
    fireEvent.click(screen.getByRole('button', { name: 'Data' }));
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    chooseImportFile(notAnExport());
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Data' }));
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));

    // Act
    chooseImportFile(exportFileWith(['Lunch']));

    // Assert
    expect(await screen.findByRole('dialog')).toBeDefined();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
