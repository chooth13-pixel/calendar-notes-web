import { useQuery } from '@tanstack/react-query';
import { useEventStore } from '../hooks/event-store-context';

export const useDayEventsFor = (date: string) => {
  const store = useEventStore();
  return useQuery({
    queryKey: ['events', date],
    queryFn: async () => {
      const events = await store.list();
      return events.filter((event) => event.date === date);
    },
  });
};
