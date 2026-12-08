import { addDays, parseISO } from 'date-fns';
import { dateString } from './today';

export const shiftDate = (date: string, days: number): string =>
  dateString(addDays(parseISO(date), days));
