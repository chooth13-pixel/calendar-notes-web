import { format, parseISO } from 'date-fns';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { CalendarEvent, NewEvent } from '../data/event-store';
import { useAddEvent } from '../hooks/use-add-event';
import { useDeleteEvent } from '../hooks/use-delete-event';
import { useUpdateEvent } from '../hooks/use-update-event';

/**
 * The colors offered in the event form, by name and CSS value.
 */
export const EVENT_COLORS = [
  { name: 'Red', value: '#dc2626' },
  { name: 'Orange', value: '#ea580c' },
  { name: 'Green', value: '#16a34a' },
  { name: 'Blue', value: '#2563eb' },
  { name: 'Purple', value: '#9333ea' },
] as const;

const fieldsOf = (form: HTMLFormElement, date: string): NewEvent => {
  const fields = new FormData(form);
  const text = (name: string) => String(fields.get(name) ?? '').trim();
  return {
    title: text('title'),
    date: text('date') || date,
    isHoliday: fields.get('isHoliday') === 'on',
    ...(text('notes') && { notes: text('notes') }),
    ...(text('color') && { color: text('color') }),
  };
};

const colorChoicesFor = (event?: CalendarEvent) =>
  event?.color && !EVENT_COLORS.some((color) => color.value === event.color)
    ? [...EVENT_COLORS, { name: 'Current color', value: event.color }]
    : EVENT_COLORS;

/**
 * The pop-up for adding an event on `date`, or, given `event`, for editing or deleting that event. It calls `onClose` once it closes, saved or not.
 * @example <EventForm date="2026-12-09" onClose={() => setFormData(null)} />
 */
export const EventForm = ({
  date,
  event,
  onClose,
}: {
  date: string;
  event?: CalendarEvent;
  onClose: () => void;
}) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const addEvent = useAddEvent();
  const updateEvent = useUpdateEvent();
  const deleteEvent = useDeleteEvent();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const save = async (submitted: FormEvent<HTMLFormElement>) => {
    submitted.preventDefault();
    const fields = fieldsOf(submitted.currentTarget, date);
    if (event) {
      // Reason: the store merges changes onto the saved event, so empty notes and "No color" are sent as unset to remove the old values.
      await updateEvent.mutateAsync({
        id: event.id,
        changes: { notes: undefined, color: undefined, ...fields },
      });
    } else {
      await addEvent.mutateAsync(fields);
    }
    dialog.current?.close();
  };

  const remove = async () => {
    if (!event) return;
    await deleteEvent.mutateAsync(event.id);
    dialog.current?.close();
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby={headingId}
      onClose={onClose}
      className="m-auto w-full max-w-md rounded-lg p-4 shadow-xl backdrop:bg-black/40"
    >
      <form onSubmit={save} className="flex flex-col gap-3">
        <h2 id={headingId} className="font-serif text-lg font-medium">
          {event
            ? 'Edit event'
            : `New event on ${format(parseISO(date), 'EEE d MMM')}`}
        </h2>
        <label className="flex flex-col gap-1">
          Title
          <input
            name="title"
            defaultValue={event?.title}
            required
            autoFocus
            className="rounded border border-gray-300 p-1"
          />
        </label>
        {event && (
          <label className="flex flex-col gap-1">
            Date
            <input
              type="date"
              name="date"
              defaultValue={event.date}
              required
              className="rounded border border-gray-300 p-1"
            />
          </label>
        )}
        <label className="flex flex-col gap-1">
          Notes
          <textarea
            name="notes"
            defaultValue={event?.notes}
            rows={3}
            className="rounded border border-gray-300 p-1"
          />
        </label>
        <fieldset className="flex flex-wrap items-center gap-3">
          <legend className="mb-1">Color</legend>
          <label className="flex items-center gap-1">
            <input
              type="radio"
              name="color"
              value=""
              defaultChecked={!event?.color}
            />
            No color
          </label>
          {colorChoicesFor(event).map((color) => (
            <label key={color.value} className="flex items-center gap-1">
              <input
                type="radio"
                name="color"
                value={color.value}
                defaultChecked={event?.color === color.value}
              />
              <span
                aria-hidden
                className="inline-block size-4 rounded-full"
                // Reason: inline, because Tailwind only keeps class names written out in full.
                style={{ backgroundColor: color.value }}
              />
              {color.name}
            </label>
          ))}
        </fieldset>
        <label className="flex items-center gap-2 self-start">
          <input
            type="checkbox"
            name="isHoliday"
            defaultChecked={event?.isHoliday}
          />
          Holiday
        </label>
        {confirmingDelete ? (
          <div className="flex items-center justify-end gap-2">
            <p className="mr-auto">Delete this event?</p>
            <button
              type="button"
              onClick={() => setConfirmingDelete(false)}
              className="rounded border border-gray-300 px-3 py-1"
            >
              Keep
            </button>
            <button
              type="button"
              onClick={remove}
              disabled={deleteEvent.isPending}
              className="rounded bg-red-700 px-3 py-1 text-white"
            >
              Delete
            </button>
          </div>
        ) : (
          <div className="flex justify-end gap-2">
            {event && (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="mr-auto rounded border border-red-700 px-3 py-1 text-red-700"
              >
                Delete
              </button>
            )}
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="rounded border border-gray-300 px-3 py-1"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={addEvent.isPending || updateEvent.isPending}
              className="rounded bg-orange-800 px-3 py-1 text-white"
            >
              Save
            </button>
          </div>
        )}
      </form>
    </dialog>
  );
};
