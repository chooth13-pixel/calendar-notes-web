import { useId, useState } from 'react';
import { buildExport, exportFileName } from '../data/export-file';
import { today } from '../dates/today';
import { useEventStore } from '../hooks/event-store-context';
import { downloadFile } from './download-file';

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
  const listId = useId();

  const exportEvents = async () => {
    const file = buildExport(await store.list(), new Date());
    download(exportFileName(today()), JSON.stringify(file, null, 2));
    setOpen(false);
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
        </div>
      )}
    </div>
  );
};
