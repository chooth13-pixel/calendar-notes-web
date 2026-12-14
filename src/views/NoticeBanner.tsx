import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';

type NoticeKind = 'error' | 'update';
type NoticeAction = { label: string; run: () => void };
type Notice = { message: string; kind: NoticeKind; action?: NoticeAction };

type Notices = {
  notice: Notice | null;
  show: (
    message: string,
    options?: { kind?: NoticeKind; action?: NoticeAction },
  ) => void;
  clear: () => void;
  close: () => void;
};

const NoticeContext = createContext<Notices | null>(null);

/** Holds the notices, so any component below it can raise or clear one with `useNotice()`. An error covers an update notice, which shows again once the error closes, so a waiting new version is never lost; a new error replaces an older one, and a new update notice replaces whatever shows. */
export const NoticeProvider = ({ children }: { children: ReactNode }) => {
  const [error, setError] = useState<Notice | null>(null);
  const [update, setUpdate] = useState<Notice | null>(null);
  // Kept the same across renders, so a component can raise a notice from an effect without raising it again on every render.
  const show = useCallback<Notices['show']>(
    (message, { kind = 'error', action } = {}) => {
      if (kind === 'error') {
        setError({ message, kind, action });
        return;
      }
      setError(null);
      setUpdate({ message, kind, action });
    },
    [],
  );
  const clear = useCallback(() => setError(null), []);
  const close = useCallback(() => {
    if (error) setError(null);
    else setUpdate(null);
  }, [error]);
  return (
    <NoticeContext.Provider
      value={{ notice: error ?? update, show, clear, close }}
    >
      {children}
    </NoticeContext.Provider>
  );
};

/**
 * Raises a notice, or clears the error notice. A notice is an error unless its kind says otherwise, and may offer one action button.
 * Use it as `const { show, clear } = useNotice(); show("That file isn't a Calendar Notes export.");`, or `show('A new version is ready.', { kind: 'update', action: { label: 'Reload', run: reload } })`
 */
export const useNotice = () => {
  const notices = useContext(NoticeContext);
  if (notices === null) {
    throw new Error('useNotice needs a NoticeProvider above it');
  }
  return notices;
};

// An error interrupts a screen reader at once, while an update waits for a pause, as it is good news rather than a problem.
const looks: Record<NoticeKind, { role: string; colors: string }> = {
  error: { role: 'alert', colors: 'bg-red-700 text-white' },
  update: { role: 'status', colors: 'bg-amber-100 text-amber-950' },
};

/** The full-width banner at the top of the page, red for an error and amber for an update. It shows the error if there is one, otherwise the update notice, and × closes the one on show. */
export const NoticeBanner = () => {
  const { notice, close } = useNotice();
  if (notice === null) return null;
  const { role, colors } = looks[notice.kind];
  return (
    <div
      role={role}
      className={`flex items-center gap-2 px-3 py-2 text-sm ${colors}`}
    >
      <p className="flex-1">{notice.message}</p>
      {notice.action && (
        <button
          type="button"
          onClick={notice.action.run}
          className="cursor-pointer rounded bg-orange-800 px-3 py-1 text-white"
        >
          {notice.action.label}
        </button>
      )}
      <button
        type="button"
        aria-label="Close notice"
        onClick={close}
        className="rounded px-2 text-lg leading-none cursor-pointer"
      >
        ×
      </button>
    </div>
  );
};
