import { isValid, parseISO } from 'date-fns';
import { SCHEMA_VERSION, type CalendarEvent } from './event-store';
import { SCHEMA_STEPS, upgradeEvent } from './schema-upgrades';
import { isCalendarDay } from '../dates/utils';

/**
 * Thrown when a file can't be imported, with a message for the user saying what is wrong.
 */
export class ImportError extends Error {
  override name = 'ImportError';
}

/**
 * Reads an export file's text and returns its events, checked and cleaned to the app's rules and upgraded to the app's schema; throws ImportError, changing nothing, when the file or any of its events is wrong.
 * @param appSchemaVersion - The schema version to upgrade to; tests give their own.
 * @param steps - The upgrade steps to run; tests give their own.
 * @example readImport(await file.text())
 */
export const readImport = (
  text: string,
  appSchemaVersion: string = SCHEMA_VERSION,
  steps = SCHEMA_STEPS,
): CalendarEvent[] => {
  try {
    const parsed = JSON.parse(text);
    if (!parsed.events) throw new Error('JSON with no events list');
    if (!parsed.schemaVersion) throw new Error('JSON with no schema version');

    const isOldData =
      parseInt(parsed.schemaVersion) < parseInt(appSchemaVersion);

    return isOldData
      ? upgradeToNew(
          parsed.events,
          appSchemaVersion,
          parsed.schemaVersion,
          steps,
        )
      : checkAndFormat(parsed.events);
  } catch (error) {
    if (error instanceof ImportError) throw error;
    throw new ImportError("This file isn't a Calendar Notes export.", {
      cause: error,
    });
  }
};

const isTimestamp = (value: unknown): value is string =>
  typeof value === 'string' && isValid(parseISO(value));

function upgradeToNew(
  events: CalendarEvent[],
  appSchemaVersion: string,
  importSchemaVersion: string,
  steps: Map<number, (event: object) => object>,
): CalendarEvent[] {
  return checkAndFormat(
    events.map((event: CalendarEvent) => {
      return upgradeEvent(
        event,
        parseInt(importSchemaVersion),
        parseInt(appSchemaVersion),
        steps,
      );
    }),
  );
}

function checkAndFormat(events: CalendarEvent[]): CalendarEvent[] {
  return events.map((event, i) => {
    if (!event.id)
      throw new ImportError(`Event ${i + 1} is an event with no id`);
    if (event.title.trim().length === 0)
      throw new ImportError(
        `Event ${i + 1} is an event whose title is only spaces`,
      );
    if (!isCalendarDay(event.date))
      throw new ImportError(
        `Event ${i + 1} is an event on a day that does not exist`,
      );
    if (typeof event.isHoliday !== 'boolean')
      throw new ImportError(
        `Event ${i + 1} is an event whose holiday mark is not true or false`,
      );
    if (event.color && typeof event.color !== 'string')
      throw new ImportError(
        `Event ${i + 1} is an event whose color is not text`,
      );
    if (!isTimestamp(event.updatedAt) || !isTimestamp(event.createdAt))
      throw new ImportError(
        `Event ${i + 1} is an event with a timestamp that is not a time`,
      );

    event.title = event.title.trim();
    event.notes = event.notes?.trim();
    return event;
  });
}
