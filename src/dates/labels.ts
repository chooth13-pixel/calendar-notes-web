import { addDays, format, parseISO } from 'date-fns';
import { mondayOf } from './utils';

export const dayLabel = (date: string): string =>
  format(parseISO(date), 'EEEE d MMMM yyyy');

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

// Use it as: monthLabel('2026-12-09') // 'December 2026'
export const monthLabel = (date: string): string =>
  format(parseISO(date), 'MMMM yyyy');
