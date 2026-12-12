import { isMonday, isValid, parseISO, previousMonday } from 'date-fns';

export const dateToString = (day: Date): string =>
  `${day.getFullYear()}-${padDate(day.getMonth() + 1)}-${padDate(day.getDate())}`;

export const firstOfMonth = (day: Date): string =>
  `${day.getFullYear()}-${padDate(day.getMonth() + 1)}-01`;

const padDate = (n: number) => String(n).padStart(2, '0');
export const mondayOf = (day: string): string => {
  const date = parseISO(day);
  return isMonday(date) ? day : dateToString(previousMonday(date));
};

// A date as YYYY-MM-DD that is a real day, so 2026-11-31 is refused, as November has 30 days.
// Use it as: isCalendarDay(params.date)
export const isCalendarDay = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  isValid(parseISO(value));
