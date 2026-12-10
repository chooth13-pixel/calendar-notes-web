import type { CalendarEvent } from './event-store';

// Returns a new list with the holidays before the other events, each group keeping its order from the given list.
// Use it as: holidaysFirst(dayEvents)
export const holidaysFirst = (events: CalendarEvent[]): CalendarEvent[] => [
  ...events.filter((event) => event.isHoliday),
  ...events.filter((event) => !event.isHoliday),
];
