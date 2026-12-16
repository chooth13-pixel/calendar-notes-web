import { type EventStore } from '../data/event-store';
import { sampleEvents } from './sample-events';

/**
 * Deletes every stored event and stores the sample events for the given day instead.
 * @example await resetToSamples(store, new Date());
 */
export async function resetToSamples(
  store: EventStore,
  today: Date,
): Promise<void> {
  await store.clear();
  for (const event of sampleEvents(today)) {
    await store.add(event);
  }
}
