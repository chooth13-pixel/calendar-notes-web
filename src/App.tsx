import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type EventStore } from './data/event-store';
import { DayView } from './views/DayView';
import { EventStoreContext } from './hooks/event-store-context';
import { today } from './dates/today';
import { Routes, Route, useParams, Navigate } from 'react-router';
import { WeekView } from './views/WeekView';
import { Frame } from './views/Frame';
import { MonthView } from './views/MonthView';
import { NoticeProvider } from './views/NoticeBanner';
import { CrashBoundary } from './views/CrashScreen';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

const DayPage = () => {
  const { date = today() } = useParams();
  return <DayView date={date} />;
};

const WeekPage = () => {
  const { date = today() } = useParams();
  return <WeekView date={date} />;
};

const MonthPage = () => {
  const { date = today() } = useParams();
  return <MonthView date={date} />;
};

/**
 * The whole app: the day, week and month pages inside the shared frame, with the event store, data loading, notices and crash screen around them. A bare `/`, `/week` or `/month` goes to today.
 * @example <BrowserRouter><App store={await openEventStore()} /></BrowserRouter>
 */
export default function App({ store }: { store: EventStore }) {
  return (
    <CrashBoundary>
      <QueryClientProvider client={queryClient}>
        <EventStoreContext.Provider value={store}>
          <NoticeProvider>
            <Routes>
              <Route element={<Frame />}>
                <Route path="/day/:date" element={<DayPage />} />
                <Route path="/week/:date" element={<WeekPage />} />
                <Route path="/month/:date" element={<MonthPage />} />
              </Route>
              <Route
                path="/"
                element={<Navigate replace to={`/day/${today()}`} />}
              />
              <Route
                path="/week"
                element={<Navigate replace to={`/week/${today()}`} />}
              />
              <Route
                path="/month"
                element={<Navigate replace to={`/month/${today()}`} />}
              />
            </Routes>
          </NoticeProvider>
        </EventStoreContext.Provider>
      </QueryClientProvider>
    </CrashBoundary>
  );
}
