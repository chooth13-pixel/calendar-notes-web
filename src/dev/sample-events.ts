import type { NewEvent } from '../data/event-store';

export function sampleEvents(today: Date): NewEvent[] {
  const year = today.getFullYear();
  const monthNumber = String(today.getMonth() + 1).padStart(2, '0');
  const month = `${year}-${monthNumber}`;
  const day = (n: number) => `${month}-${String(n).padStart(2, '0')}`;

  return [
    { title: 'Public Holiday', date: day(1), isHoliday: true, color: 'pink' },
    { title: 'Lunch', date: day(2), color: 'blue' },
    { title: 'Team stand-up', date: day(3) },
    { title: 'Meeting', date: day(3) },
    { title: 'Coffee', date: day(3) },
    { title: 'Lunch', date: day(3) },
  ];
}
