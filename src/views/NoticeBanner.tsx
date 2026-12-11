import { createContext, useContext, useState, type ReactNode } from 'react';

type Notices = {
  notice: string | null;
  show: (message: string) => void;
  clear: () => void;
};

const NoticeContext = createContext<Notices | null>(null);

/** Holds the one notice on show, so any component below it can raise or clear it with `useNotice()`. */
export const NoticeProvider = ({ children }: { children: ReactNode }) => {
  const [notice, setNotice] = useState<string | null>(null);
  return (
    <NoticeContext.Provider
      value={{
        notice,
        show: setNotice,
        clear: () => setNotice(null),
      }}
    >
      {children}
    </NoticeContext.Provider>
  );
};

/**
 * Raises or clears the page's notice.
 * Use it as `const { show, clear } = useNotice(); show("That file isn't a Calendar Notes export.");`
 */
export const useNotice = () => {
  const notices = useContext(NoticeContext);
  if (notices === null) {
    throw new Error('useNotice needs a NoticeProvider above it');
  }
  return notices;
};

/** The full-width error banner at the top of the page. It stays until × closes it or the next notice replaces it. */
export const NoticeBanner = () => {
  const { notice, clear } = useNotice();
  if (notice === null) return null;
  return (
    <div
      role="alert"
      className="flex items-center gap-2 bg-red-700 px-3 py-2 text-sm text-white"
    >
      <p className="flex-1">{notice}</p>
      <button
        type="button"
        aria-label="Close notice"
        onClick={clear}
        className="rounded px-2 text-lg leading-none cursor-pointer"
      >
        ×
      </button>
    </div>
  );
};
