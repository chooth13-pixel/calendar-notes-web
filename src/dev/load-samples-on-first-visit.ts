import { type EventStore } from '../data/event-store';
import { resetToSamples } from './reset-to-samples';

const samplesLoadedKey = 'demo-samples-loaded';

export async function loadSamplesOnFirstVisit(
  store: EventStore,
  today: Date,
): Promise<void> {
  if (localStorage.getItem(samplesLoadedKey)) {
    return;
  }
  await resetToSamples(store, today);
  localStorage.setItem(samplesLoadedKey, 'yes');
}
