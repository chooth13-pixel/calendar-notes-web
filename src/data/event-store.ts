import { version } from '../../package.json';

/**
 * The schema version of the stored events: the app version's major and minor parts, such as `1.0`, which go up only when the event schema changes.
 */
export const SCHEMA_VERSION = version.split('.').slice(0, 2).join('.');

/**
 * An event as it is stored: a title on a calendar day, with optional notes and color, and when it was made and last changed.
 */
export interface CalendarEvent {
  id: string;
  title: string;
  /** The calendar day, as `YYYY-MM-DD`. */
  date: string;
  isHoliday: boolean;
  notes?: string;
  /** A color value from `EVENT_COLORS` in `views/EventForm.tsx`. */
  color?: string;
  /** An ISO 8601 timestamp in UTC. */
  createdAt: string;
  /** An ISO 8601 timestamp in UTC. */
  updatedAt: string;
}

/**
 * An event before it is stored: the store adds its id and timestamps, and `isHoliday` defaults to `false`.
 */
export type NewEvent = Omit<
  CalendarEvent,
  'id' | 'createdAt' | 'updatedAt' | 'isHoliday'
> & { isHoliday?: boolean };

/**
 * Reads and writes events.
 *
 * Reason: the app picks one store, so an online version can replace the browser one later.
 */
export interface EventStore {
  /** Stores a new event and returns it with its id and timestamps. */
  add(event: NewEvent): Promise<CalendarEvent>;
  /** Returns the event with this id, or `undefined` when there is none. */
  get(id: string): Promise<CalendarEvent | undefined>;
  /** Returns every stored event, in no set order. */
  list(): Promise<CalendarEvent[]>;
  /** Applies the changes to the event with this id, sets its `updatedAt`, and returns it; rejects when there is no such event. */
  update(id: string, changes: Partial<NewEvent>): Promise<CalendarEvent>;
  /** Removes the event with this id; does nothing when there is none. */
  delete(id: string): Promise<void>;
  /** Removes every stored event. */
  clear(): Promise<void>;
  /**
   * Swaps every stored event for these, as they are, in one step, so a failure keeps the old events.
   * @example await store.replaceAll(readImport(await file.text()))
   */
  replaceAll(events: CalendarEvent[]): Promise<void>;
}
