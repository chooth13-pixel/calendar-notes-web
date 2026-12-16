import { useEffect } from 'react';
import {
  Navigate,
  Outlet,
  useLocation,
  useMatch,
  useParams,
} from 'react-router';
import { today } from '../dates/today';
import { isCalendarDay } from '../dates/utils';
import { AppUpdate } from './AppUpdate';
import { CrashBoundary } from './CrashScreen';
import { DataMenu } from './DataMenu';
import { NewEventButton } from './NewEventButton';
import { NoticeBanner, useNotice } from './NoticeBanner';
import { Toolbar, type View } from './Toolbar';

/**
 * The notice shown when the address has no valid date and the app goes to today instead.
 */
export const badDateNotice = "That address had no valid date, so here's today.";

// Reason: the toolbar can't label a day that doesn't exist, such as one mistyped in the address bar, so such an address goes to today's view of the same kind instead.
const GoToToday = ({ view }: { view: View }) => {
  const { show } = useNotice();
  useEffect(() => show(badDateNotice), [show]);
  return <Navigate replace to={`/${view}/${today()}`} />;
};

/**
 * The layout around every calendar page: update and error notices, the toolbar with its New event and Data buttons, and the page itself, which shows the crash screen if it breaks. An address with no valid date goes to today's page of the same view.
 * @example <Route element={<Frame />}>...</Route>
 */
export const Frame = () => {
  const params = useParams();
  const { pathname } = useLocation();
  let view: View = 'day';
  if (useMatch('/week/:date')) {
    view = 'week';
  }
  if (useMatch('/month/:date')) {
    view = 'month';
  }
  if (!isCalendarDay(params.date)) return <GoToToday view={view} />;
  return (
    <>
      <AppUpdate />
      <NoticeBanner />
      <Toolbar
        view={view}
        date={params.date}
        menu={
          <>
            <NewEventButton date={params.date} />
            <DataMenu />
          </>
        }
      />
      <main className="flex min-h-0 flex-1 flex-col overflow-auto">
        <CrashBoundary resetKey={pathname}>
          <Outlet />
        </CrashBoundary>
      </main>
    </>
  );
};
