import { parseISO, isMonday, previousMonday } from 'date-fns';

export const dateToString = (day: Date): string =>
  `${day.getFullYear()}-${padDate(day.getMonth() + 1)}-${padDate(day.getDate())}`;

export const firstOfMonth = (day: Date): string =>
  `${day.getFullYear()}-${padDate(day.getMonth() + 1)}-01`;

const padDate = (n: number) => String(n).padStart(2, '0');
export const mondayOf = (day: string): string => {
  const date = parseISO(day);
  return isMonday(date) ? day : dateToString(previousMonday(date));
};
