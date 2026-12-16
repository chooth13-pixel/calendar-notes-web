import { addDays, parseISO } from 'date-fns';
import { dateToString } from './utils';

/**
 * Lists the seven days of the week starting on a Monday.
 * @example weekDays('2026-12-07') // ['2026-12-07', ..., '2026-12-13']
 */
export const weekDays = (monday: string): string[] => {
  const days = [monday];
  const mondayDate = parseISO(monday);
  for (let i = 1; i < 7; i++) {
    days.push(dateToString(addDays(mondayDate, i)));
  }
  return days;
};
