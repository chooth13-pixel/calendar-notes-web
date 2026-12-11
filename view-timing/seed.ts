import { type Page } from '@playwright/test';
import { addDays, format, isWeekend, parseISO } from 'date-fns';
import { type CalendarEvent } from '../src/data/event-store';

export const eventCount = 5000;
const eventsPerWeekday = 10;

// Builds a busy calendar around today, two years at the default count: 10 events on each weekday, half the weekdays before today and half after, with the first event of each month's first weekday marked as a holiday.
// Use it as: busyEvents('2026-12-09'), or busyEvents('2026-12-09', 20000, 'Imported event')
export function busyEvents(
  today: string,
  count = eventCount,
  title = 'Busy event',
): CalendarEvent[] {
  const weekdays: string[] = [];
  const days = count / eventsPerWeekday;
  let day = addDays(parseISO(today), -Math.round((days / 5) * 7) / 2);
  while (weekdays.length < days) {
    if (!isWeekend(day)) weekdays.push(format(day, 'yyyy-MM-dd'));
    day = addDays(day, 1);
  }
  const stamp = new Date().toISOString();
  const seenMonths = new Set<string>();
  return weekdays.flatMap((date) => {
    const month = date.slice(0, 7);
    const firstOfMonth = !seenMonths.has(month);
    seenMonths.add(month);
    return Array.from({ length: eventsPerWeekday }, (_, slot) => ({
      id: `busy-${date}-${slot}`,
      title: `${title} ${slot + 1}`,
      date,
      isHoliday: firstOfMonth && slot === 0,
      notes: 'A note long enough to look like a real one, kept with the event.',
      createdAt: stamp,
      updatedAt: stamp,
    }));
  });
}

// Writes the events straight into the app's own browser storage, in one transaction, after the app has opened it once so the storage already has the app's schema.
// Use it as: await seedStore(page, busyEvents(today)) on a page that has loaded the app
export const seedStore = (page: Page, events: CalendarEvent[]) =>
  page.evaluate(
    (records) =>
      new Promise<void>((done, fail) => {
        const request = indexedDB.open('calendar-notes');
        request.onerror = () => fail(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction('events', 'readwrite');
          const store = tx.objectStore('events');
          store.clear();
          for (const record of records) store.put(record);
          tx.oncomplete = () => {
            db.close();
            done();
          };
          tx.onerror = () => fail(tx.error);
        };
      }),
    events,
  );
