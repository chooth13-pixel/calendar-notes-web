import { useQuery } from '@tanstack/react-query';
import { holidaysFirst } from '../data/holidays-first';
import { useEventStore } from '../hooks/event-store-context';

/**
 * Loads the events on a day, holidays first.
 * @example const { data: dayEvents = [] } = useDayEventsFor('2026-12-09');
 */
export const useDayEventsFor = (date: string) => {
  const store = useEventStore();
  return useQuery({
    queryKey: ['events', date],
    queryFn: async () => {
      const events = await store.list();
      return holidaysFirst(events.filter((event) => event.date === date));
    },
  });
};
