import { type EventStore } from './event-store';
import { IndexedDbEventStore } from './indexeddb-event-store';

export async function openEventStore(): Promise<EventStore> {
  return await IndexedDbEventStore.open();
}
