import { EventCard } from './EventCard';
import { EventForm } from './EventForm';
import { useDayEventsFor } from '../hooks/use-day-events';
import { useId, useState, type MouseEvent } from 'react';
import { format, parseISO } from 'date-fns';

export const DayView = ({ date }: { date: string }) => {
  const { data: events = [] } = useDayEventsFor(date);
  const id = useId();
  const [isFormOpen, setFormOpen] = useState(false);

  const addOnEmptySpace = (clicked: MouseEvent) => {
    if ((clicked.target as Element).closest('article')) return;
    setFormOpen(true);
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
              <EventCard event={event} />
            </li>
          ))}
        </ul>
      </section>
      {isFormOpen && (
        <EventForm date={date} onClose={() => setFormOpen(false)} />
      )}
    </>
  );
};
