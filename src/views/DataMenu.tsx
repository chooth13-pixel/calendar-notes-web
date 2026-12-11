import { ChangeEvent, useId, useRef, useState } from 'react';
import { buildExport, exportFileName } from '../data/export-file';
import { today } from '../dates/today';
import { useEventStore } from '../hooks/event-store-context';
import { downloadFile } from './download-file';
import { CalendarEvent } from '../data/event-store';
import { ImportError, readImport } from '../data/import-file';
import { useReplaceEvent } from '../hooks/use-replace-event';

const button =
  'rounded border border-orange-300 bg-white px-3 py-1 text-orange-900 hover:bg-orange-50';

/** The toolbar's Data menu, with Export, which saves every stored event to a file. Tests pass their own `download`. */
export const DataMenu = ({
  download = downloadFile,
}: {
  download?: typeof downloadFile;
}) => {
  const store = useEventStore();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{
    stored: number;
    events: CalendarEvent[];
  } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const replaceEvent = useReplaceEvent();

  const exportEvents = async () => {
    const file = buildExport(await store.list(), new Date());
    download(exportFileName(today()), JSON.stringify(file, null, 2));
    setOpen(false);
  };

  const chooseFile = async (event: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = event.target.files?.[0];
    // Cleared so choosing the same file again still fires a change.
    event.target.value = '';
    if (!file) return;

    try {
      const events = readImport(await file.text());
      setPending({ stored: (await store.list()).length, events });
      dialog.current?.showModal();
    } catch (error) {
      if (error instanceof ImportError) {
        setError(error.message);
      } else {
        throw error;
      }
    }
    setOpen(false);
  };

  const replace = async () => {
    await replaceEvent.mutateAsync(pending!.events);
    dialog.current?.close();
  };

  return (
    <div
      className="relative"
      onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen(!open)}
        className={button}
      >
        Data
      </button>
      {open && (
        <div
          id={listId}
          className="absolute right-0 z-10 mt-1 flex flex-col rounded border border-orange-300 bg-white shadow"
        >
          <button
            type="button"
            onClick={() => void exportEvents()}
            className="px-4 py-1 text-left whitespace-nowrap text-orange-900 hover:bg-orange-50"
          >
            Export
          </button>
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            className="px-4 py-1 text-left whitespace-nowrap text-orange-900 hover:bg-orange-50"
          >
            Import
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            aria-label="Import file"
            className="hidden"
            onChange={(event) => void chooseFile(event)}
          />
        </div>
      )}
      <dialog
        ref={dialog}
        className="m-auto w-full max-w-md rounded-lg p-4 shadow-xl backdrop:bg-black/40"
        onClose={() => {
          setPending(null);
        }}
      >
        <h2 className="font-serif text-lg font-medium">Import Events</h2>
        <p className="pt-2 pb-5">
          {`Replace your ${pending?.stored} events with the ${pending?.events.length} 
        events in this file?`}
        </p>
        <button
          type="button"
          onClick={() => replace()}
          className="rounded bg-orange-800 px-3 py-1 text-white"
        >
          Replace
        </button>
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          className="rounded border border-gray-300 px-3 py-1"
        >
          Cancel
        </button>
      </dialog>
      {error && (
        <p
          role="alert"
          className="absolute right-50 z-10 mt-1 w-64 rounded border
  border-red-700 bg-red-50 px-3 py-2 text-sm text-red-700 shadow"
        >
          {error}
        </p>
      )}
    </div>
  );
};
