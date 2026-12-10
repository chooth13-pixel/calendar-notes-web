import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { parseISO } from 'date-fns';
import type { CalendarEvent } from '../data/event-store';
import { monthDays } from '../dates/month';
import { firstOfMonth } from '../dates/utils';
import { useEventStore } from './event-store-context';

// Loads the events of the month grid holding the date in one read, keyed by each of its 42 days.
// Use it as: const { data: monthEvents = {} } = useMonthEventsFor('2026-12-09');
export const useMonthEventsFor = (
  date: string,
): UseQueryResult<Record<string, CalendarEvent[]>> => {
  const store = useEventStore();
  return useQuery({
    queryKey: ['events', 'month', firstOfMonth(parseISO(date))],
    queryFn: async () => {
      const events = await store.list();
      return Object.fromEntries(
        monthDays(date).map((day) => [
          day,
          events
            .filter((event) => event.date === day)
            .sort((a, b) => Number(b.isHoliday) - Number(a.isHoliday)),
        ]),
      );
    },
  });
};
