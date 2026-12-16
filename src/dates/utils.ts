import { isMonday, isValid, parseISO, previousMonday } from 'date-fns';

/**
 * Returns a date as `YYYY-MM-DD`, in the browser's time zone.
 * @example dateToString(new Date(2026, 11, 9)) // '2026-12-09'
 */
export const dateToString = (day: Date): string =>
  `${day.getFullYear()}-${padDate(day.getMonth() + 1)}-${padDate(day.getDate())}`;

/**
 * Returns the 1st of the month holding a date, as `YYYY-MM-DD`.
 * @example firstOfMonth(new Date(2026, 11, 9)) // '2026-12-01'
 */
export const firstOfMonth = (day: Date): string =>
  `${day.getFullYear()}-${padDate(day.getMonth() + 1)}-01`;

const padDate = (n: number) => String(n).padStart(2, '0');

/**
 * Returns the Monday on or before a date, as `YYYY-MM-DD`.
 * @example mondayOf('2026-12-09') // '2026-12-07'
 */
export const mondayOf = (day: string): string => {
  const date = parseISO(day);
  return isMonday(date) ? day : dateToString(previousMonday(date));
};

/**
 * Tells whether a value is a date as `YYYY-MM-DD` that is a real day, so 2026-11-31 is refused, as November has 30 days.
 * @example isCalendarDay(params.date)
 */
export const isCalendarDay = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  isValid(parseISO(value));
