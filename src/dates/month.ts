import { addDays, parseISO } from 'date-fns';
import { dateToString, firstOfMonth } from './utils';
import { mondayOf } from './utils';

/**
 * Lists the 42 days of the 6-week grid for the month holding the date, starting on the Monday on or before the 1st.
 * @example monthDays('2026-12-09') // ['2026-11-30', ..., '2027-01-10']
 */
export const monthDays = (dateString: string): string[] => {
  const days = [];
  const date = parseISO(dateString);
  const firstOfMonthDate = firstOfMonth(date);

  const mondayDate = parseISO(mondayOf(firstOfMonthDate));

  for (let i = 0; i < 7 * 6; i++) {
    days.push(dateToString(addDays(mondayDate, i)));
  }
  return days;
};
