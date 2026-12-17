import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { openDB } from 'idb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SCHEMA_VERSION, type CalendarEvent } from './event-store';
import { IndexedDbEventStore } from './indexeddb-event-store';
import { SCHEMA_STEPS } from './schema-upgrades';

const machineZone = process.env.TZ;

const savedEvent = {
  id: 'saved-event',
  title: 'Dentist',
  date: '2026-11-03',
  isHoliday: false,
  createdAt: '2026-11-01T09:00:00.000Z',
  updatedAt: '2026-11-01T09:00:00.000Z',
};

const currentMajor = Number(SCHEMA_VERSION.split('.')[0]);

// Written straight into the database at a given IndexedDB version, without the store's own code.
async function saveAtVersion(version: number, events: object[]): Promise<void> {
  const db = await openDB('calendar-notes', version, {
    upgrade: (db) => {
      db.createObjectStore('events', { keyPath: 'id' });
    },
  });
  for (const event of events) {
    await db.put('events', event);
  }
  db.close();
}

// Reads the database's IndexedDB version and events without the store's own code.
async function storedDatabase(): Promise<{
  version: number;
  events: unknown[];
}> {
  const db = await openDB('calendar-notes');
  const stored = { version: db.version, events: await db.getAll('events') };
  db.close();
  return stored;
}

// Checks the move took effect, so a test can't quietly run in the machine's own zone.
function moveToZone(zone: string): void {
  process.env.TZ = zone;
  expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(zone);
}

describe('IndexedDbEventStore', () => {
  beforeEach(() => {
    // Reason: a fresh database per test, so no test sees another test's events.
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
    // Reason: 1 November 2026 is the day New York's clocks go back an hour.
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
      // Reason: a fresh store, as if the app was reopened after the trip.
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
    THEN the database's IndexedDB version is web's major version`, async () => {
    // Arrange: the shared setup gives empty storage.

    // Act
    await IndexedDbEventStore.open();

    // Assert
    expect(await storedDatabase()).toEqual({
      version: currentMajor,
      events: [],
    });
  });

  it(`GIVEN a database at web's major version
    WHEN the app is reopened
    THEN the version reads back the same`, async () => {
    // Arrange
    await IndexedDbEventStore.open();

    // Act
    await IndexedDbEventStore.open();

    // Assert
    expect((await storedDatabase()).version).toBe(currentMajor);
  });

  it(`GIVEN a database saved by an app from a newer major version
    WHEN this app opens it
    THEN opening fails
    AND the database and its events are left as they were`, async () => {
    // Arrange
    await saveAtVersion(currentMajor + 1, [savedEvent]);

    // Act
    const opening = IndexedDbEventStore.open();

    // Assert
    await expect(opening).rejects.toThrow();
    expect(await storedDatabase()).toEqual({
      version: currentMajor + 1,
      events: [savedEvent],
    });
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

  it(`GIVEN an event saved in the current schema as a holiday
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

  it(`GIVEN events saved at the current major version
    WHEN the store is opened by the next major version, with an upgrade step
    THEN the step runs on every event
    AND the database moves to the next major version`, async () => {
    // Arrange
    await saveAtVersion(currentMajor, [savedEvent]);
    const nextMajor = currentMajor + 1;
    const steps = new Map(SCHEMA_STEPS).set(nextMajor, (event: object) => ({
      ...event,
      category: 'personal',
    }));

    // Act
    await IndexedDbEventStore.open({ schemaVersion: `${nextMajor}.0`, steps });

    // Assert
    expect(await storedDatabase()).toEqual({
      version: nextMajor,
      events: [{ ...savedEvent, category: 'personal' }],
    });
  });

  it(`GIVEN events saved at the current major version
    WHEN the store is opened by the next major version
    AND its upgrade step fails
    THEN opening fails
    AND the database and its events are left as they were`, async () => {
    // Arrange
    await saveAtVersion(currentMajor, [savedEvent]);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const nextMajor = currentMajor + 1;
    const steps = new Map(SCHEMA_STEPS).set(nextMajor, () => {
      throw new Error('Step failed');
    });

    // Act
    const opening = IndexedDbEventStore.open({
      schemaVersion: `${nextMajor}.0`,
      steps,
    });

    // Assert
    await expect(opening).rejects.toThrow();
    expect(await storedDatabase()).toEqual({
      version: currentMajor,
      events: [savedEvent],
    });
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

  it(`GIVEN a store with two saved events
    WHEN all events are replaced with a holiday that has notes and a color, and a plain event
    THEN the store holds only those two
    AND each keeps its id, notes, color and holiday mark`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    await store.add({ title: 'Dentist', date: '2026-11-03' });
    await store.add({ title: 'Gym', date: '2026-11-04' });
    const holiday = {
      id: 'imported-holiday',
      title: 'Christmas Day',
      date: '2026-12-25',
      isHoliday: true,
      notes: 'Lunch at noon',
      color: '#dc2626',
      createdAt: '2026-12-02T08:00:00.000Z',
      updatedAt: '2026-12-03T08:00:00.000Z',
    };
    const imported = [holiday, savedEvent];

    // Act
    await store.replaceAll(imported);

    // Assert
    const stored = await store.list();
    expect(stored).toHaveLength(2);
    expect(stored).toEqual(expect.arrayContaining(imported));
  });

  it(`GIVEN a store with a saved event
    WHEN all events are replaced and writing the second new event fails
    THEN the replace fails
    AND the store still holds only the saved event`, async () => {
    // Arrange
    const store = await IndexedDbEventStore.open();
    await store.replaceAll([savedEvent]);
    const goodEvent = { ...savedEvent, id: 'imported-good' };
    // Reason: storage refuses an event with no id, as its key is the id.
    const unwritable = {
      ...savedEvent,
      id: undefined,
    } as unknown as CalendarEvent;

    // Act
    const replacing = store.replaceAll([goodEvent, unwritable]);

    // Assert
    await expect(replacing).rejects.toThrow();
    expect(await store.list()).toEqual([savedEvent]);
  });

  it(`GIVEN events saved by a newer minor version, with a field this app doesn't know
    WHEN this app opens the store
    THEN it opens
    AND the event reads back with the unknown field`, async () => {
    // Arrange
    const newerEvent = { ...savedEvent, startTime: '09:30' };
    await saveAtVersion(currentMajor, [newerEvent]);

    // Act
    const store = await IndexedDbEventStore.open();

    // Assert
    expect(await store.list()).toEqual([newerEvent]);
  });

  it(`GIVEN an event saved by a newer minor version, with a field this app doesn't know
    WHEN this app edits its title
    THEN the unknown field is kept in storage`, async () => {
    // Arrange
    const newerEvent = { ...savedEvent, startTime: '09:30' };
    await saveAtVersion(currentMajor, [newerEvent]);
    const store = await IndexedDbEventStore.open();

    // Act
    await store.update(newerEvent.id, { title: 'Dentist, moved' });

    // Assert
    expect((await storedDatabase()).events).toEqual([
      expect.objectContaining({ title: 'Dentist, moved', startTime: '09:30' }),
    ]);
  });
});
