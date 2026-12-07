import { createContext, useContext } from 'react';
import type { EventStore } from '../data/event-store';

export const EventStoreContext = createContext<EventStore | null>(null);

export const useEventStore = () => {
  const eventStore = useContext(EventStoreContext);
  if (eventStore === null) {
    throw new Error(
      'useEventStore needs a EventStoreContext.Provider above it',
    );
  }
  return eventStore;
};
