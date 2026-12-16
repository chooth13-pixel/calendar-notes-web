import { useWeekEventsFor } from '../hooks/use-week-events';
import { format, parseISO } from 'date-fns';
import { useState, type MouseEvent } from 'react';
import { EventCard } from './EventCard';
import { EventForm } from './EventForm';
import type { CalendarEvent } from '../data/event-store';
import { today } from '../dates/today';

/**
 * The week page: seven day columns, Monday to Sunday, of event cards, holidays first. Clicking a card edits its event, and clicking a column's empty space adds one on that day.
 * @example <WeekView date="2026-12-09" />
 */
export const WeekView = ({ date }: { date: string }) => {
  const { data: weekEvents = {} } = useWeekEventsFor(date);
  const [formData, setFormData] = useState<{
    date: string;
    event?: CalendarEvent;
  } | null>(null);

  const addOnEmptySpace = (day: string) => (clicked: MouseEvent) => {
    if ((clicked.target as Element).closest('article')) return;
    setFormData({ date: day });
  };

  return (
    <div className="flex flex-1 overflow-x-auto">
      <div className="grid min-w-[56rem] flex-1 grid-cols-7">
        {Object.entries(weekEvents).map(([day, events]) => (
          <section
            key={day}
            className="flex min-w-0 cursor-pointer flex-col rounded aria-[current=date]:bg-golden"
            aria-labelledby={day}
            aria-current={day === today() ? 'date' : undefined}
            onClick={addOnEmptySpace(day)}
          >
            <h2
              id={day}
              className="font-serif font-medium text-lg p-2 flex justify-center"
            >
              {format(parseISO(day), 'EEE d MMM')}
            </h2>
            <ul className="flex flex-1 flex-col gap-2 p-2">
              {events.map((event) => (
                <li key={event.id} className="cursor-default">
                  <EventCard
                    event={event}
                    onEdit={() => setFormData({ date: event.date, event })}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {formData && (
        <EventForm
          date={formData.date}
          event={formData.event}
          onClose={() => setFormData(null)}
        />
      )}
    </div>
  );
};
