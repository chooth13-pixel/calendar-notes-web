import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import { IndexedDbEventStore } from '../data/indexeddb-event-store';
import { loadSamplesOnFirstVisit } from './load-samples-on-first-visit';
import { sampleEvents } from './sample-events';

const today = new Date(2027, 1, 10);

describe('loadSamplesOnFirstVisit', () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    localStorage.clear();
  });

  it(`GIVEN a first visit with an empty store
    WHEN the samples are loaded on first visit
    THEN it holds the sample events`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();

    // Act
    await loadSamplesOnFirstVisit(store, today);

    // Assert
    const stored = await store.list();
    expect(stored).toHaveLength(sampleEvents(today).length);
  });

  it(`GIVEN a later visit after every sample event was deleted
    WHEN the samples are loaded on first visit
    THEN the store stays empty`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    await loadSamplesOnFirstVisit(store, today);
    await store.clear();

    // Act
    await loadSamplesOnFirstVisit(store, today);

    // Assert
    expect(await store.list()).toEqual([]);
  });

  it(`GIVEN a later visit with an event added by hand
    WHEN the samples are loaded on first visit
    THEN it still holds that event`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    await loadSamplesOnFirstVisit(store, today);
    await store.clear();
    const added = await store.add({
      title: 'Added by hand',
      date: '2027-02-14',
    });

    // Act
    await loadSamplesOnFirstVisit(store, today);

    // Assert
    expect(await store.list()).toEqual([added]);
  });
});
