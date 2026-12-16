import { EventCard } from './EventCard';
import { EventForm } from './EventForm';
import type { CalendarEvent } from '../data/event-store';
import { useDayEventsFor } from '../hooks/use-day-events';
import { useId, useState, type MouseEvent } from 'react';
import { format, parseISO } from 'date-fns';

/**
 * The day page: the day's events as cards, holidays first. Clicking a card edits its event, and clicking empty space adds one.
 * @example <DayView date="2026-12-09" />
 */
export const DayView = ({ date }: { date: string }) => {
  const { data: events = [] } = useDayEventsFor(date);
  const id = useId();
  const [formData, setFormData] = useState<{
    date: string;
    event?: CalendarEvent;
  } | null>(null);

  const addOnEmptySpace = (clicked: MouseEvent) => {
    if ((clicked.target as Element).closest('article')) return;
    setFormData({ date });
  };

  return (
    <>
      <section
        aria-labelledby={id}
        className="flex flex-1 cursor-pointer flex-col"
        onClick={addOnEmptySpace}
      >
        <h2
          id={id}
          className={`font-serif font-medium text-lg p-2 flex justify-center text-orange-800`}
        >
          {format(parseISO(date), 'EEE d MMM')}
        </h2>
        <ul className="flex flex-1 flex-col gap-2">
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
      {formData && (
        <EventForm
          date={formData.date}
          event={formData.event}
          onClose={() => setFormData(null)}
        />
      )}
    </>
  );
};
