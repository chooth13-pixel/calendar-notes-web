import { addDays, addMonths, parseISO } from 'date-fns';
import { dateToString } from './utils';

export const shiftDate = (date: string, days: number): string =>
  dateToString(addDays(parseISO(date), days));

// Moves the date by whole months, landing on the month's last day when it is shorter.
// Use it as: shiftMonth('2027-01-31', 1) // '2027-02-28'
export const shiftMonth = (date: string, months: number): string =>
  dateToString(addMonths(parseISO(date), months));
