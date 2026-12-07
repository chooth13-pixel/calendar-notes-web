import { type EventStore } from '../data/event-store';
import { sampleEvents } from './sample-events';

export async function resetToSamples(
  store: EventStore,
  today: Date,
): Promise<void> {
  await store.clear();
  for (const event of sampleEvents(today)) {
    await store.add(event);
  }
}
