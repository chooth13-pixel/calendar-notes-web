import { useQuery } from '@tanstack/react-query';
import { holidaysFirst } from '../data/holidays-first';
import { useEventStore } from '../hooks/event-store-context';
import { weekDays } from '../dates/week';
import { mondayOf } from '../dates/utils';

/**
 * Loads the events of the Monday-to-Sunday week holding the date in one read, keyed by each of its 7 days, holidays first.
 * @example const { data: weekEvents = {} } = useWeekEventsFor('2026-12-09');
 */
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
