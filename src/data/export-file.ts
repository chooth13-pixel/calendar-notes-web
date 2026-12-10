import { SCHEMA_VERSION, type CalendarEvent } from './event-store';

export interface ExportFile {
  schemaVersion: string;
  exportedAt: string;
  events: CalendarEvent[];
}

// Returns the export file's content for these events: the schema version they follow, when the export was made (in UTC) and the events themselves.
// Use it as: buildExport(await store.list(), new Date())
export const buildExport = (
  events: CalendarEvent[],
  now: Date,
): ExportFile => ({
  schemaVersion: SCHEMA_VERSION,
  exportedAt: now.toISOString(),
  events,
});

// Returns the export file's name for a calendar day, so each day's backup keeps its own file.
// Use it as: exportFileName(today())
export const exportFileName = (date: string): string =>
  `calendar-notes-${date}.json`;
