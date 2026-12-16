import { addDays, parseISO } from 'date-fns';
import type { NewEvent } from '../data/event-store';
import { dateToString } from '../dates/utils';
import { mondayOf } from '../dates/utils';
import { monthDays } from '../dates/month';
import { weekDays } from '../dates/week';

const monthEvents: Omit<NewEvent, 'date'>[] = [
  { title: 'Book club', color: 'purple' },
  { title: 'Gym' },
  { title: 'Haircut', color: 'green' },
  { title: 'Rent due', color: 'orange' },
  { title: 'Bank Holiday', isHoliday: true, color: 'pink' },
  { title: 'Parents visit', color: 'blue' },
];

/**
 * Returns sample events for trying out the views: a busy week holding the given day, with a long title and two holidays, and two or three events in each other week of its month grid.
 * @example sampleEvents(new Date())
 */
export function sampleEvents(today: Date): NewEvent[] {
  const monday = parseISO(mondayOf(dateToString(today)));
  const events: Omit<NewEvent, 'date'>[] = [
    { title: 'Public Holiday', isHoliday: true, color: 'pink' },
    { title: 'Lunch', color: 'blue' },
    { title: 'Lunch', color: 'blue' },
    { title: 'Lunch', color: 'blue' },
    { title: 'Dinner', color: 'blue' },
    { title: 'Dinner', color: 'blue' },
    { title: 'Dinner', color: 'blue' },
    { title: 'Breakfast', color: 'blue' },
    { title: 'Breakfast', color: 'blue' },
    { title: 'Breakfast', color: 'blue' },
    { title: 'Team stand-up' },
    { title: 'Meeting' },
    { title: 'Meeting' },
    { title: 'Meeting' },
    { title: 'Work' },
    { title: 'Work' },
    { title: 'Work' },
    { title: 'Coffee' },
    { title: 'Lunch' },
    { title: 'Founders Day', isHoliday: true, color: 'orange' },
    { title: 'Dentist', color: 'green' },
    {
      title:
        'Quarterly planning with the whole team, followed by dinner near the station',
      color: 'purple',
    },
    { title: 'Call Mum' },
  ];
  const thisWeek = events.map((event, index) => ({
    ...event,
    date: dateToString(addDays(monday, index % 7)),
  }));
  const week = weekDays(dateToString(monday));
  // Reason: taking every third day of the month grid outside this week gives each of its other weeks two or three events.
  const restOfMonth = monthDays(dateToString(today))
    .filter((day) => !week.includes(day))
    .filter((_day, index) => index % 3 === 0)
    .map((date, index) => ({
      ...monthEvents[index % monthEvents.length],
      date,
    }));
  return [...thisWeek, ...restOfMonth];
}
