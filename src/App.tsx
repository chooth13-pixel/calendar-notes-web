import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type EventStore } from './data/event-store';
import { DayView } from './views/DayView';
import { EventStoreContext } from './hooks/event-store-context';
import { today } from './dates/today';
import { Routes, Route, useParams, Navigate } from 'react-router';
import { WeekView } from './views/WeekView';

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

export default function App({ store }: { store: EventStore }) {
  return (
    <QueryClientProvider client={queryClient}>
      <EventStoreContext.Provider value={store}>
        <Routes>
          <Route
            path="/"
            element={<Navigate replace to={`/day/${today()}`} />}
          />
          <Route path="/day/:date" element={<DayPage />} />
          <Route
            path="/week"
            element={<Navigate replace to={`/week/${today()}`} />}
          />
          <Route path="/week/:date" element={<WeekPage />} />
        </Routes>
      </EventStoreContext.Provider>
    </QueryClientProvider>
  );
}
