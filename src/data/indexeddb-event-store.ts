import { IDBPTransaction, openDB, type DBSchema, type IDBPDatabase } from 'idb';
import {
  SCHEMA_VERSION,
  type CalendarEvent,
  type EventStore,
  type NewEvent,
} from './event-store';
import { SCHEMA_STEPS, upgradeEvent } from './schema-upgrades';

interface CalendarDb extends DBSchema {
  events: { key: string; value: CalendarEvent };
}

const DB_NAME = 'calendar-notes';

export class IndexedDbEventStore implements EventStore {
  private constructor(private readonly db: IDBPDatabase<CalendarDb>) {}

  static async open({
    schemaVersion = SCHEMA_VERSION,
    steps = SCHEMA_STEPS,
  } = {}) {
    const db = await openDB<CalendarDb>(DB_NAME, parseInt(schemaVersion), {
      upgrade: async (db, oldVersion, _newVersion, tx) => {
        if (oldVersion === 0) {
          db.createObjectStore('events', { keyPath: 'id' });
          return;
        }
        await upgradeAllEvents(tx, oldVersion);
      },
    });
    return new IndexedDbEventStore(db);

    async function upgradeAllEvents(
      tx: IDBPTransaction<CalendarDb, 'events'[], 'versionchange'>,
      oldVersion: number,
    ) {
      try {
        let cursor = await tx.objectStore('events').openCursor();
        while (cursor) {
          await cursor.update(
            upgradeEvent(
              cursor.value,
              oldVersion,
              parseInt(schemaVersion),
              steps,
            ),
          );
          cursor = await cursor.continue();
        }
      } catch (error) {
        console.error(error);
        // openDB already rejects with the abort, so the transaction's own done promise is not needed.
        tx.done.catch(() => undefined);
        tx.abort();
      }
    }
  }

  async add(event: NewEvent): Promise<CalendarEvent> {
    const date = new Date().toISOString();
    const saved: CalendarEvent = {
      ...event,
      id: crypto.randomUUID(),
      isHoliday: event.isHoliday ?? false,
      createdAt: date,
      updatedAt: date,
    };
    await this.db.add('events', saved);
    return saved;
  }

  async get(id: string): Promise<CalendarEvent | undefined> {
    return this.db.get('events', id);
  }

  async list(): Promise<CalendarEvent[]> {
    return this.db.getAll('events');
  }

  async update(id: string, changes: Partial<NewEvent>): Promise<CalendarEvent> {
    // Note: In a idb transaction only await the transaction operation, awaiting another async operation will cause transaction to fail with TransactionInactiveError
    const tx = this.db.transaction('events', 'readwrite');
    const event = await tx.store.get(id);
    if (!event) throw new Error('Event not found');
    const updated: CalendarEvent = {
      ...event,
      ...changes,
      updatedAt: new Date().toISOString(),
    };
    await tx.store.put(updated);
    await tx.done;
    return updated;
  }

  async delete(id: string): Promise<void> {
    await this.db.delete('events', id);
  }

  async clear(): Promise<void> {
    await this.db.clear('events');
  }

  // Swaps every stored event for these, as they are, in one transaction, so a failure keeps the old events.
  // Use it as: await store.replaceAll(readImport(await file.text()))
  async replaceAll(events: CalendarEvent[]): Promise<void> {
    const tx = this.db.transaction('events', 'readwrite');
    await tx.store.clear();
    try {
      for (const event of events) {
        await tx.store.add(event);
      }
    } catch (error) {
      tx.done.catch(() => undefined);
      tx.abort();
      throw error;
    }
    await tx.done;
  }
}
