import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type EventStore } from './data/event-store';
import { DayView } from './views/DayView';
import { EventStoreContext } from './hooks/event-store-context';
import { today } from './dates/today';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

export default function App({ store }: { store: EventStore }) {
  return (
    <QueryClientProvider client={queryClient}>
      <EventStoreContext.Provider value={store}>
        <DayView date={today()} />
      </EventStoreContext.Provider>
    </QueryClientProvider>
  );
}
