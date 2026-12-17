import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { IndexedDbEventStore } from '../data/indexeddb-event-store';
import { sampleEvents } from './sample-events';
import { SeedPanel } from './SeedPanel';

describe('SeedPanel', () => {
  beforeEach(() => {
    // Reason: a fresh database per test, so no test sees another test's events.
    globalThis.indexedDB = new IDBFactory();
  });

  afterEach(() => {
    // Reason: Testing Library clears the page by itself only when Vitest's globals are on, which they aren't here.
    cleanup();
  });

  it(`GIVEN an empty store
    WHEN the seed panel is shown
    THEN it shows 0 stored events`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();

    // Act
    render(<SeedPanel store={store} />);

    // Assert
    expect(await screen.findByText('Stored events: 0')).toBeDefined();
  });

  it(`GIVEN an empty store shown in the seed panel
    WHEN Reset to samples is clicked
    THEN the panel shows the number of sample events`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    render(<SeedPanel store={store} />);
    await screen.findByText('Stored events: 0');

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Reset to samples' }));

    // Assert
    const count = sampleEvents(new Date()).length;
    expect(await screen.findByText(`Stored events: ${count}`)).toBeDefined();
  });
});
