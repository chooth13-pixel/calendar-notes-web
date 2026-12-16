import { useState } from 'react';
import { EventForm } from './EventForm';

const button =
  'rounded border border-orange-300 bg-white px-3 py-1 text-orange-900 hover:bg-orange-50';

/**
 * The toolbar's New event button, which opens `EventForm` for `date`.
 *
 * Reason: it's the way to add an event without a mouse, as clicking a day's empty space needs one.
 * @example <NewEventButton date="2026-12-09" />
 */
export const NewEventButton = ({ date }: { date: string }) => {
  const [adding, setAdding] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAdding(true)} className={button}>
        New event
      </button>
      {adding && <EventForm date={date} onClose={() => setAdding(false)} />}
    </>
  );
};
