import { type ReactNode } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { today } from '../dates/today';

const views = ['day', 'week', 'month'];

// Reason: read from the browser's own address rather than the router, as the router itself may be what broke.
const viewInAddress = () => {
  const first = window.location.pathname.split('/')[1];
  return views.includes(first) ? first : 'day';
};

/**
 * The message shown in place of a screen that broke while drawing, with a way to try again and a way to today. React logs the error to the console.
 * @example <ErrorBoundary fallbackRender={() => <CrashScreen />}>...</ErrorBoundary> // or through CrashBoundary
 * @param props - The screen's options.
 * @param props.reload - Reloads the page; tests give their own.
 */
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
        href={`/${viewInAddress()}/${today()}`}
        className="rounded border border-gray-300 px-3 py-1"
      >
        Go to today
      </a>
    </div>
  </div>
);

/**
 * Shows `CrashScreen` in place of its children when they throw while drawing, and tries them again when `resetKey` changes, such as on a new address.
 * @example <CrashBoundary resetKey={pathname}><Outlet /></CrashBoundary>
 */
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
