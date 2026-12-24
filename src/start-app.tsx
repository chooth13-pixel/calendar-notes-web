import { StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { type EventStore } from './data/event-store';
import { openEventStore } from './data/open-event-store';
import { CrashScreen } from './views/CrashScreen';

export async function startApp(
  container: HTMLElement,
  {
    openStore = openEventStore,
    reload,
  }: { openStore?: () => Promise<EventStore>; reload?: () => void } = {},
): Promise<Root> {
  const root = createRoot(container);

  let store: EventStore;
  try {
    store = await openStore();
  } catch (error) {
    console.error(error);
    // Reason: the update prompt lives inside the app, which isn't drawn here, so a waiting fixed version is applied at once or Reload would keep serving the cached broken one.
    const updateServiceWorker = registerSW({
      immediate: true,
      onNeedRefresh: () => void updateServiceWorker(true),
    });
    root.render(
      <StrictMode>
        <CrashScreen reload={reload} />
      </StrictMode>,
    );
    return root;
  }

  if (import.meta.env.MODE === 'demo') {
    const { loadSamplesOnFirstVisit } =
      await import('./dev/load-samples-on-first-visit');
    await loadSamplesOnFirstVisit(store, new Date());
  }

  root.render(
    <StrictMode>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <App store={store} />
      </BrowserRouter>
    </StrictMode>,
  );
  return root;
}
