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

export const badDateNotice = "That address had no valid date, so here's today.";

// Reason: the toolbar can't label a day that doesn't exist, such as one mistyped in the address bar, so such an address goes to today's view of the same kind instead.
const GoToToday = ({ view }: { view: View }) => {
  const { show } = useNotice();
  useEffect(() => show(badDateNotice), [show]);
  return <Navigate replace to={`/${view}/${today()}`} />;
};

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
