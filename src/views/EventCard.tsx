import type { CalendarEvent } from '../data/event-store';
import { useId } from 'react';

export const EventCard = ({ event }: { event: CalendarEvent }) => {
  const id = useId();
  return (
    <article
      aria-labelledby={id}
      className={`rounded border border-l-8 border-gray-200 border-l-gray-400 p-2 ${
        event.isHoliday ? 'bg-amber-50' : 'bg-white'
      }`}
      // Inline, because Tailwind only keeps class names written out in full, and an event's colour is only known at run time.
      style={event.color ? { borderLeftColor: event.color } : undefined}
    >
      <h3 id={id} className="font-medium break-words">
        {event.title}
      </h3>
      {event.isHoliday && (
        <span className="text-xs font-semibold text-amber-800 uppercase">
          Holiday
        </span>
      )}
    </article>
  );
};
