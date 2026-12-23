import { type ReactNode } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { today } from '../dates/today';

const views = ['day', 'week', 'month'];
const base = import.meta.env.BASE_URL;

// Reason: read from the browser's own address rather than the router, as the router itself may be what broke.
const viewInAddress = () => {
  const first = window.location.pathname.slice(base.length).split('/')[0];
  return views.includes(first) ? first : 'day';
};

export const CrashScreen = ({
  reload = () => window.location.reload(),
}: {
  reload?: () => void;
}) => (
  <div role="alert" className="flex flex-col items-start gap-3 p-6">
    <h2 className="font-serif text-lg font-medium">Something went wrong.</h2>
    <p>Your events are safe. Reload to try again, or go to today.</p>
    <div className="flex gap-2">
      <button
        type="button"
        onClick={reload}
        className="cursor-pointer rounded bg-orange-800 px-3 py-1 text-white"
      >
        Reload
      </button>
      {/* Reason: a full page load works even when the app's own navigation is what broke. */}
      <a
        href={`${base}${viewInAddress()}/${today()}`}
        className="rounded border border-gray-300 px-3 py-1"
      >
        Go to today
      </a>
    </div>
  </div>
);

export const CrashBoundary = ({
  resetKey,
  children,
}: {
  resetKey?: string;
  children: ReactNode;
}) => (
  <ErrorBoundary fallbackRender={() => <CrashScreen />} resetKeys={[resetKey]}>
    {children}
  </ErrorBoundary>
);
