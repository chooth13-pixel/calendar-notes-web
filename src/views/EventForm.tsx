import { format, parseISO } from 'date-fns';
import { useEffect, useId, useRef, type FormEvent } from 'react';
import type { NewEvent } from '../data/event-store';
import { useAddEvent } from '../hooks/use-add-event';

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
    date,
    isHoliday: fields.get('isHoliday') === 'on',
    ...(text('notes') && { notes: text('notes') }),
    ...(text('color') && { color: text('color') }),
  };
};

export const EventForm = ({
  date,
  onClose,
}: {
  date: string;
  onClose: () => void;
}) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const addEvent = useAddEvent();

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const save = async (submitted: FormEvent<HTMLFormElement>) => {
    submitted.preventDefault();
    await addEvent.mutateAsync(fieldsOf(submitted.currentTarget, date));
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
          New event on {format(parseISO(date), 'EEE d MMM')}
        </h2>
        <label className="flex flex-col gap-1">
          Title
          <input
            name="title"
            required
            autoFocus
            className="rounded border border-gray-300 p-1"
          />
        </label>
        <label className="flex flex-col gap-1">
          Notes
          <textarea
            name="notes"
            rows={3}
            className="rounded border border-gray-300 p-1"
          />
        </label>
        <fieldset className="flex flex-wrap items-center gap-3">
          <legend className="mb-1">Color</legend>
          <label className="flex items-center gap-1">
            <input type="radio" name="color" value="" defaultChecked />
            No color
          </label>
          {EVENT_COLORS.map((color) => (
            <label key={color.value} className="flex items-center gap-1">
              <input type="radio" name="color" value={color.value} />
              <span
                aria-hidden
                className="inline-block size-4 rounded-full"
                // Inline, because Tailwind only keeps class names written out in full.
                style={{ backgroundColor: color.value }}
              />
              {color.name}
            </label>
          ))}
        </fieldset>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="isHoliday" />
          Holiday
        </label>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="rounded border border-gray-300 px-3 py-1"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={addEvent.isPending}
            className="rounded bg-orange-800 px-3 py-1 text-white"
          >
            Save
          </button>
        </div>
      </form>
    </dialog>
  );
};
