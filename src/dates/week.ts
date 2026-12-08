import { addDays, isMonday, previousMonday, parseISO } from 'date-fns';
import { dateString } from './today';

export const mondayOf = (day: string): string => {
  const date = parseISO(day);
  return isMonday(date) ? day : dateString(previousMonday(date));
};

export const weekDays = (monday: string): string[] => {
  const days = [monday];
  for (let i = 1; i < 7; i++) {
    days.push(dateString(addDays(parseISO(monday), i)));
  }
  return days;
};
