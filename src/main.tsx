import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { requestPersistentStorage } from './data/persistent-storage';
import { openEventStore } from './data/open-event-store';
import { BrowserRouter } from 'react-router';

const root = document.getElementById('root');
if (!root) {
  throw new Error('The #root element is missing from index.html');
}

requestPersistentStorage().then((storage) => {
  console.info(`Storage: ${storage}`);
});

if (import.meta.env.DEV) {
  void import('./dev/mount-seed-panel').then(({ mountSeedPanel }) =>
    mountSeedPanel(),
  );
}

const store = await openEventStore();

if (import.meta.env.MODE === 'demo') {
  const { loadSamplesOnFirstVisit } =
    await import('./dev/load-samples-on-first-visit');
  await loadSamplesOnFirstVisit(store, new Date());
}

createRoot(root).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <App store={store} />
    </BrowserRouter>
  </StrictMode>,
);
