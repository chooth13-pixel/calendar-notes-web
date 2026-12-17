import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import { openEventStore } from './open-event-store';

describe('openEventStore', () => {
  beforeEach(() => {
    // Reason: a fresh database per test, so no test sees another test's events.
    globalThis.indexedDB = new IDBFactory();
  });

  it(`GIVEN the app starting
    WHEN it opens its event store
    THEN the store saves events and reads them back`, async () => {
    // Arrange
    const store = await openEventStore();

    // Act
    const saved = await store.add({ title: 'Dentist', date: '2026-11-03' });

    // Assert
    expect(await store.get(saved.id)).toEqual(saved);
  });
});
