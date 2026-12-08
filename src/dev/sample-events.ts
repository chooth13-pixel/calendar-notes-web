import { addDays, parseISO } from 'date-fns';
import type { NewEvent } from '../data/event-store';
import { dateString } from '../dates/today';
import { mondayOf } from '../dates/week';

export function sampleEvents(today: Date): NewEvent[] {
  const monday = parseISO(mondayOf(dateString(today)));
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
  return events.map((event, index) => ({
    ...event,
    date: dateString(addDays(monday, index % 7)),
  }));
}
