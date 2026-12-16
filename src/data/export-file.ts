import { SCHEMA_VERSION, type CalendarEvent } from './event-store';

/**
 * The content of an export file: the schema version its events follow, when it was made (an ISO 8601 timestamp in UTC) and the events.
 */
export interface ExportFile {
  schemaVersion: string;
  exportedAt: string;
  events: CalendarEvent[];
}

/**
 * Returns the export file's content for these events, stamped with the current schema version and the given time.
 * @example buildExport(await store.list(), new Date())
 */
export const buildExport = (
  events: CalendarEvent[],
  now: Date,
): ExportFile => ({
  schemaVersion: SCHEMA_VERSION,
  exportedAt: now.toISOString(),
  events,
});

/**
 * Returns the export file's name for a calendar day, so each day's backup keeps its own file.
 * @example exportFileName(today()) // 'calendar-notes-2027-01-31.json'
 */
export const exportFileName = (date: string): string =>
  `calendar-notes-${date}.json`;
