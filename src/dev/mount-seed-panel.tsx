import { createRoot } from 'react-dom/client';
import { openEventStore } from '../data/open-event-store';
import { SeedPanel } from './SeedPanel';

export async function mountSeedPanel(): Promise<void> {
  const store = await openEventStore();
  const container = document.body.appendChild(document.createElement('div'));
  // Reason: the margin pushes it to the foot of the page, below the app however short the app's content is.
  container.className = 'mt-auto border-t border-gray-200 p-2';
  createRoot(container).render(<SeedPanel store={store} />);
}
