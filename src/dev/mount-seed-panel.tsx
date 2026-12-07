import { createRoot } from 'react-dom/client';
import { openEventStore } from '../data/open-event-store';
import { SeedPanel } from './SeedPanel';

export async function mountSeedPanel(): Promise<void> {
  const store = await openEventStore();
  const container = document.body.appendChild(document.createElement('div'));
  // Pushed to the foot of the page, below the app however short its content is.
  container.className = 'mt-auto border-t border-gray-200 p-2';
  createRoot(container).render(<SeedPanel store={store} />);
}
