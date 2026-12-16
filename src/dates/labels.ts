import { addDays, format, parseISO } from 'date-fns';
import { mondayOf } from './utils';

/**
 * Returns the day view's heading for a date.
 * @example dayLabel('2026-12-09') // 'Wednesday 9 December 2026'
 */
export const dayLabel = (date: string): string =>
  format(parseISO(date), 'EEEE d MMMM yyyy');

/**
 * Returns the week view's heading for the Monday-to-Sunday week holding a date, naming the month and year only once when the week stays in them.
 * @example weekLabel('2026-12-09') // '7 – 13 Dec 2026'
 */
export const weekLabel = (date: string): string => {
  const monday = parseISO(mondayOf(date));
  const sunday = addDays(monday, 6);
  const toDate = format(sunday, 'd MMM yyyy');

  if (monday.getFullYear() < sunday.getFullYear())
    return `${format(monday, 'd MMM yyyy')} – ${toDate}`;

  if (monday.getMonth() < sunday.getMonth())
    return `${format(monday, 'd MMM')} – ${toDate}`;

  return `${format(monday, 'd')} – ${toDate}`;
};

/**
 * Returns the month view's heading for the month holding a date.
 * @example monthLabel('2026-12-09') // 'December 2026'
 */
export const monthLabel = (date: string): string =>
  format(parseISO(date), 'MMMM yyyy');
