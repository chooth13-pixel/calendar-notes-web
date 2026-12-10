import { useQuery } from '@tanstack/react-query';
import { holidaysFirst } from '../data/holidays-first';
import { useEventStore } from '../hooks/event-store-context';
import { weekDays } from '../dates/week';
import { mondayOf } from '../dates/utils';

export const useWeekEventsFor = (date: string) => {
  const store = useEventStore();
  return useQuery({
    queryKey: ['events', 'week', mondayOf(date)],
    queryFn: async () => {
      const events = await store.list();
      return Object.fromEntries(
        weekDays(mondayOf(date)).map((day) => [
          day,
          holidaysFirst(events.filter((event) => event.date === day)),
        ]),
      );
    },
  });
};
