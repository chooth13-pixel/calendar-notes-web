import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { openDB } from 'idb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SHAPE_VERSION } from './event-store';
import { IndexedDbEventStore } from './indexeddb-event-store';
import { SHAPE_STEPS } from './shape-upgrades';

const machineZone = process.env.TZ;

const shape1Event = {
  id: 'shape-1-event',
  title: 'Dentist',
  date: '2026-11-03',
  createdAt: '2026-11-01T09:00:00.000Z',
  updatedAt: '2026-11-01T09:00:00.000Z',
};

// Written straight into a version-1 database, as the app saved it before shape 2, without the store's own code.
async function saveShape1Events(events: object[]): Promise<void> {
  const db = await openDB('calendar-notes', 1, {
    upgrade: (db) => {
      db.createObjectStore('events', { keyPath: 'id' });
    },
  });
  for (const event of events) {
    await db.put('events', event);
  }
  db.close();
}

// Checks the move took effect, so a test can't quietly run in the machine's own zone.
function moveToZone(zone: string): void {
  process.env.TZ = zone;
  expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(zone);
}

describe('IndexedDbEventStore', () => {
  beforeEach(() => {
    // A fresh database per test, so no test sees another test's events.
    globalThis.indexedDB = new IDBFactory();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    if (machineZone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = machineZone;
    }
  });

  it(`GIVEN a saved event
    WHEN it is read back
    THEN it is the same event`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    const saved = await store.add({ title: 'Dentist', date: '2026-11-03' });

    // Act
    const byId = await store.get(saved.id);
    const all = await store.list();

    // Assert
    expect(byId).toEqual(saved);
    expect(all).toEqual([saved]);
  });

  it(`GIVEN an event with notes and a color
    WHEN it is read back
    THEN both are kept`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    const saved = await store.add({
      title: 'Dentist',
      date: '2026-11-03',
      notes: 'Bring the form',
      color: '#3b82f6',
    });

    // Act
    const byId = await store.get(saved.id);

    // Assert
    expect(byId).toMatchObject({
      id: saved.id,
      title: 'Dentist',
      date: '2026-11-03',
      notes: 'Bring the form',
      color: '#3b82f6',
    });
  });

  it(`GIVEN a fixed clock
    WHEN an event is saved
    THEN its created and last changed times are that moment in UTC`, async () => {
    // Arrange
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-03T09:30:00Z'));
    const store = await IndexedDbEventStore.open();

    // Act
    const saved = await store.add({ title: 'Dentist', date: '2026-11-03' });
    const byId = await store.get(saved.id);

    // Assert
    expect(byId?.createdAt).toBe('2026-12-03T09:30:00.000Z');
    expect(byId?.updatedAt).toBe('2026-12-03T09:30:00.000Z');
  });

  it.each([
    { from: 'Pacific/Kiritimati', to: 'Pacific/Pago_Pago', date: '2026-11-03' },
    { from: 'Pacific/Pago_Pago', to: 'Pacific/Kiritimati', date: '2026-11-03' },
    // 1 November 2026 is the day New York's clocks go back an hour.
    { from: 'Pacific/Kiritimati', to: 'America/New_York', date: '2026-11-01' },
  ])(
    `GIVEN an event saved in $from
      WHEN it is read back in $to
      THEN it is on the same calendar day`,
    async ({ from, to, date }) => {
      // Arrange
      moveToZone(from);
      const homeStore = await IndexedDbEventStore.open();
      const saved = await homeStore.add({
        title: 'Dentist',
        date,
      });

      // Act
      moveToZone(to);
      // A fresh store, as if the app was reopened after the trip.
      const awayStore = await IndexedDbEventStore.open();
      const byId = await awayStore.get(saved.id);

      // Assert
      expect(byId?.date).toBe(date);
    },
  );

  it(`GIVEN a saved event
    WHEN its title is changed later
    THEN its last changed time moves forward
    AND its created time stays the same`, async () => {
    // Arrange
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-03T09:30:00Z'));
    const store = await IndexedDbEventStore.open();
    const saved = await store.add({ title: 'Dentist', date: '2026-11-03' });
    vi.setSystemTime(new Date('2026-12-04T14:00:00Z'));

    // Act
    const changed = await store.update(saved.id, { title: 'Dentist at 10' });
    const byId = await store.get(saved.id);

    // Assert
    expect(byId).toEqual(changed);
    expect(byId).toEqual({
      ...saved,
      title: 'Dentist at 10',
      updatedAt: '2026-12-04T14:00:00.000Z',
    });
  });

  it(`GIVEN no saved event with an id
    WHEN that id is changed
    THEN it fails with event not found`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();

    // Act
    const changing = store.update('missing-id', { title: 'Dentist' });

    // Assert
    await expect(changing).rejects.toThrow('Event not found');
  });

  it(`GIVEN two saved events
    WHEN one is deleted
    THEN only the other one is read back`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    const dentist = await store.add({ title: 'Dentist', date: '2026-11-03' });
    const gym = await store.add({ title: 'Gym', date: '2026-11-03' });

    // Act
    await store.delete(dentist.id);

    // Assert
    expect(await store.get(dentist.id)).toBeUndefined();
    expect(await store.list()).toEqual([gym]);
  });

  it(`GIVEN no saved event with an id
    WHEN that id is deleted
    THEN it succeeds quietly`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();

    // Act
    const deleting = store.delete('missing-id');

    // Assert
    await expect(deleting).resolves.toBeUndefined();
  });

  it(`GIVEN empty browser storage
    WHEN the store is opened for the first time
    THEN the database is stored at the current shape version`, async () => {
    // Arrange: the shared setup gives empty storage.

    // Act
    await IndexedDbEventStore.open();

    // Assert
    expect(await indexedDB.databases()).toEqual([
      { name: 'calendar-notes', version: SHAPE_VERSION },
    ]);
  });

  it(`GIVEN a database stored at the current shape version
    WHEN the app is reopened
    THEN the stored shape version reads back the same`, async () => {
    // Arrange
    await IndexedDbEventStore.open();

    // Act
    await IndexedDbEventStore.open();

    // Assert
    expect(await indexedDB.databases()).toEqual([
      { name: 'calendar-notes', version: SHAPE_VERSION },
    ]);
  });

  it(`GIVEN events saved in shape 1
    WHEN the store is opened
    THEN each event is upgraded to the current shape
    AND keeps its other fields`, async () => {
    // Arrange
    await saveShape1Events([shape1Event]);

    // Act
    const store = await IndexedDbEventStore.open();

    // Assert
    expect(await store.list()).toEqual([{ ...shape1Event, isHoliday: false }]);
  });

  it(`GIVEN empty browser storage
    WHEN an event is added without saying whether it is a holiday
    THEN it is saved as not a holiday`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();

    // Act
    const saved = await store.add({ title: 'Dentist', date: '2026-11-03' });

    // Assert
    expect(await store.get(saved.id)).toMatchObject({ isHoliday: false });
  });

  it(`GIVEN an event saved in the current shape as a holiday
    WHEN the app is reopened
    THEN the event is left as it is`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    const saved = await store.add({
      title: 'New Year',
      date: '2027-01-01',
      isHoliday: true,
    });

    // Act
    const reopened = await IndexedDbEventStore.open();

    // Assert
    expect(await reopened.list()).toEqual([saved]);
  });

  it(`GIVEN events saved in shape 1
    WHEN the store is opened at shape 3
    THEN the 1-to-2 step runs
    AND then the 2-to-3 step runs`, async () => {
    // Arrange
    await saveShape1Events([shape1Event]);
    const steps = new Map(SHAPE_STEPS).set(2, (event) => ({
      ...event,
      category: 'personal',
    }));

    // Act
    const store = await IndexedDbEventStore.open({ version: 3, steps });

    // Assert
    expect(await store.list()).toEqual([
      { ...shape1Event, isHoliday: false, category: 'personal' },
    ]);
    expect(await indexedDB.databases()).toEqual([
      { name: 'calendar-notes', version: 3 },
    ]);
  });

  it(`GIVEN events saved in shape 1
    WHEN the store is opened at shape 3
    AND the 2-to-3 step fails
    THEN opening fails
    AND the database stays at shape 1 with its events unchanged`, async () => {
    // Arrange
    await saveShape1Events([shape1Event]);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const steps = new Map(SHAPE_STEPS).set(2, () => {
      throw new Error('Step failed');
    });

    // Act
    const opening = IndexedDbEventStore.open({ version: 3, steps });

    // Assert
    await expect(opening).rejects.toThrow();
    const db = await openDB('calendar-notes');
    expect(db.version).toBe(1);
    expect(await db.getAll('events')).toEqual([shape1Event]);
    db.close();
  });

  it(`GIVEN a store with saved events
    WHEN it is cleared
    THEN it holds no events`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    await store.add({ title: 'Dentist', date: '2026-11-03' });
    await store.add({ title: 'Gym', date: '2026-11-04' });

    // Act
    await store.clear();

    // Assert
    expect(await store.list()).toEqual([]);
  });
});
