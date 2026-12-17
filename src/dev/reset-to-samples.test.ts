import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import { IndexedDbEventStore } from '../data/indexeddb-event-store';
import { resetToSamples } from './reset-to-samples';
import { sampleEvents } from './sample-events';

const today = new Date(2027, 1, 10);

describe('resetToSamples', () => {
  beforeEach(() => {
    // Reason: a fresh database per test, so no test sees another test's events.
    globalThis.indexedDB = new IDBFactory();
  });

  it(`GIVEN a store holding an event added by hand
    WHEN it is reset to the samples
    THEN it holds exactly the sample events`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    await store.add({ title: 'Added by hand', date: '2027-02-14' });

    // Act
    await resetToSamples(store, today);

    // Assert
    const samples = sampleEvents(today);
    const stored = await store.list();
    expect(stored).toHaveLength(samples.length);
    expect(stored).toEqual(
      expect.arrayContaining(
        samples.map((sample) => expect.objectContaining(sample)),
      ),
    );
  });
});
