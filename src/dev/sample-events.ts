import type { NewEvent } from '../data/event-store';

export function sampleEvents(today: Date): NewEvent[] {
  const year = today.getFullYear();
  const monthNumber = String(today.getMonth() + 1).padStart(2, '0');
  const month = `${year}-${monthNumber}`;
  const day = (n: number) => `${month}-${String(n).padStart(2, '0')}`;

  return [
    { title: 'Public Holiday', date: day(1), isHoliday: true, color: 'pink' },
    { title: 'Lunch', date: day(today.getDate()), color: 'blue' },
    { title: 'Team stand-up', date: day(3) },
    { title: 'Meeting', date: day(today.getDate()) },
    { title: 'Coffee', date: day(today.getDate()) },
    { title: 'Lunch', date: day(today.getDate()) },
    {
      title: 'Founders Day',
      date: day(today.getDate()),
      isHoliday: true,
      color: 'orange',
    },
    { title: 'Dentist', date: day(today.getDate()), color: 'green' },
    {
      title:
        'Quarterly planning with the whole team, followed by dinner near the station',
      date: day(today.getDate()),
      color: 'purple',
    },
    { title: 'Call Mum', date: day(today.getDate()) },
  ];
}
