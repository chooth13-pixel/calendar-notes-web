import { createContext, useContext } from 'react';
import type { EventStore } from '../data/event-store';

/**
 * Hands the app's event store to the components below its provider.
 * @example <EventStoreContext.Provider value={store}>...</EventStoreContext.Provider>
 */
export const EventStoreContext = createContext<EventStore | null>(null);

/**
 * Returns the event store from the nearest {@link EventStoreContext} provider; throws when there is none.
 * @example const store = useEventStore();
 */
export const useEventStore = () => {
  const eventStore = useContext(EventStoreContext);
  if (eventStore === null) {
    throw new Error(
      'useEventStore needs a EventStoreContext.Provider above it',
    );
  }
  return eventStore;
};
