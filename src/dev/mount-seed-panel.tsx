import { createRoot } from 'react-dom/client';
import { openEventStore } from '../data/open-event-store';
import { SeedPanel } from './SeedPanel';

export async function mountSeedPanel(): Promise<void> {
  const store = await openEventStore();
  const container = document.body.appendChild(document.createElement('div'));
  createRoot(container).render(<SeedPanel store={store} />);
}
