import { addDays, parseISO } from 'date-fns';
import { dateToString } from './utils';

export const weekDays = (monday: string): string[] => {
  const days = [monday];
  const mondayDate = parseISO(monday);
  for (let i = 1; i < 7; i++) {
    days.push(dateToString(addDays(mondayDate, i)));
  }
  return days;
};
