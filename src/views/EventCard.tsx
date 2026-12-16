import type { CalendarEvent } from '../data/event-store';
import { useId } from 'react';

const article = (event: CalendarEvent, mini: boolean): string =>
  `group relative rounded border border-gray-200 border-l-gray-400 ${mini ? 'flex items-baseline gap-1 border-l-4 px-1 text-sm' : 'border-l-8 p-2'} ${event.isHoliday ? 'bg-amber-50' : 'bg-white'} hover:bg-amber-100`;

/**
 * Shows an event as a card with its colour strip; mini is the one-line version for a month cell, with a long title cut short. Clicking anywhere on the card calls `onEdit`.
 * @example <EventCard event={event} onEdit={() => edit(event)} mini />
 */
export const EventCard = ({
  event,
  onEdit,
  mini = false,
}: {
  event: CalendarEvent;
  onEdit: () => void;
  mini?: boolean;
}) => {
  const id = useId();
  return (
    <article
      aria-labelledby={id}
      className={article(event, mini)}
      // Reason: inline, because Tailwind only keeps class names written out in full, and an event's colour is only known at run time.
      style={event.color ? { borderLeftColor: event.color } : undefined}
    >
      <h3
        id={id}
        className={
          mini ? 'min-w-0 truncate font-medium' : 'font-medium break-words'
        }
      >
        <button
          type="button"
          onClick={onEdit}
          // Reason: the button's ::after covers the whole card, so a click anywhere on it edits, while the button stays named by the title alone.
          className="cursor-pointer text-left after:absolute after:inset-0"
        >
          {event.title}
        </button>
      </h3>
      {event.isHoliday && (
        <span className="shrink-0 text-xs font-semibold text-amber-800 uppercase">
          Holiday
        </span>
      )}
    </article>
  );
};
