import type { CalendarEvent } from '../data/event-store';
import { useId } from 'react';

const article = (event: CalendarEvent): string | undefined =>
  `group relative rounded border border-l-8 border-gray-200 border-l-gray-400 p-2 ${event.isHoliday ? 'bg-amber-50' : 'bg-white'} hover:bg-orange-200`;

export const EventCard = ({
  event,
  onEdit,
}: {
  event: CalendarEvent;
  onEdit: () => void;
}) => {
  const id = useId();
  return (
    <article
      aria-labelledby={id}
      className={article(event)}
      // Inline, because Tailwind only keeps class names written out in full, and an event's colour is only known at run time.
      style={event.color ? { borderLeftColor: event.color } : undefined}
    >
      <h3 id={id} className="font-medium break-words">
        <button
          type="button"
          onClick={onEdit}
          // The button's ::after covers the whole card, so a click anywhere on it edits, while the button stays named by the title alone.
          className="cursor-pointer text-left after:absolute after:inset-0"
        >
          {event.title}
        </button>
      </h3>
      {event.isHoliday && (
        <span className="text-xs font-semibold text-amber-800 uppercase">
          Holiday
        </span>
      )}
    </article>
  );
};
