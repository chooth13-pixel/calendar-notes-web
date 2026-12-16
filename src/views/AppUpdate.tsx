import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useNotice } from './NoticeBanner';

// Reason: the browser looks for a new service worker only when a page loads, and the app can stay open for days without one, so it also looks every hour.
const updateCheckMs = 60 * 60 * 1000;

/**
 * Registers the service worker that keeps the app's files for offline use, and raises an update notice with Reload once a new version is waiting. Nothing changes until Reload is tapped, so an edit in progress is never lost.
 * @example <AppUpdate /> // once, below the NoticeProvider
 */
export const AppUpdate = () => {
  const { show } = useNotice();
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW: (_url, registration) => {
      if (!registration) return;
      setInterval(() => void registration.update(), updateCheckMs);
    },
  });

  useEffect(() => {
    if (!needRefresh) return;
    show('A new version of Calendar Notes is ready.', {
      kind: 'update',
      action: { label: 'Reload', run: () => void updateServiceWorker() },
    });
  }, [needRefresh, show, updateServiceWorker]);

  return null;
};
