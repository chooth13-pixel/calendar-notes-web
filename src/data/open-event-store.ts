import { type EventStore } from './event-store';
import { IndexedDbEventStore } from './indexeddb-event-store';

/**
 * Opens the app's event store, upgrading stored events to the current schema first when needed.
 * @example const store = await openEventStore()
 */
export async function openEventStore(): Promise<EventStore> {
  return await IndexedDbEventStore.open();
}
