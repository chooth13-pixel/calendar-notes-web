import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { CalendarEvent, EventStore, NewEvent } from './event-store';

interface CalendarDb extends DBSchema {
  events: { key: string; value: CalendarEvent };
}

const DB_NAME = 'calendar-notes';
const DB_VERSION = 1;

export class IndexedDbEventStore implements EventStore {
  private constructor(private readonly db: IDBPDatabase<CalendarDb>) {}

  static async open() {
    const db = await openDB<CalendarDb>(DB_NAME, DB_VERSION, {
      upgrade: (db) => {
        db.createObjectStore('events', { keyPath: 'id' });
      },
    });
    return new IndexedDbEventStore(db);
  }

  async add(event: NewEvent): Promise<CalendarEvent> {
    const date = new Date().toISOString();
    const saved: CalendarEvent = {
      ...event,
      id: crypto.randomUUID(),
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
}
