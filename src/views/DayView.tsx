import { EventCard } from './EventCard';
import { useDayEventsFor } from '../hooks/use-day-events';
import { useId } from 'react';
import { format, parseISO } from 'date-fns';

export const DayView = ({ date }: { date: string }) => {
  const { data: events = [] } = useDayEventsFor(date);
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <h2
        id={id}
        className={`font-serif font-medium text-lg p-2 flex justify-center text-orange-800`}
      >
        {format(parseISO(date), 'EEEE d MMMM yyyy')}
      </h2>
      <ul className="flex flex-col gap-2">
        {events.map((event) => (
          <li key={event.id}>
            <EventCard event={event} />
          </li>
        ))}
      </ul>
    </section>
  );
};
