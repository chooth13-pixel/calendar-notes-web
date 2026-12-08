import { useQuery } from '@tanstack/react-query';
import { useEventStore } from '../hooks/event-store-context';
import { mondayOf, weekDays } from '../dates/week';

export const useWeekEventsFor = (date: string) => {
  const store = useEventStore();
  return useQuery({
    queryKey: ['events', 'week', mondayOf(date)],
    queryFn: async () => {
      const events = await store.list();
      return Object.fromEntries(
        weekDays(mondayOf(date)).map((day) => [
          day,
          events.filter((event) => event.date === day),
        ]),
      );
    },
  });
};
