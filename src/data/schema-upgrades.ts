import { type CalendarEvent } from './event-store';

/**
 * Turns one stored event from the schema major version before into the next one.
 */
export type SchemaStep = (event: object) => object;

/**
 * The upgrade steps, keyed by the schema major version each one upgrades to. It is empty until a major version changes how events are stored.
 */
export const SCHEMA_STEPS = new Map<number, SchemaStep>();

/**
 * Upgrades one event from a schema major version to a newer one, running each step in between in order; a missing step leaves the event as it is.
 * @example upgradeEvent(storedEvent, 1, 2)
 */
export function upgradeEvent(
  event: object,
  fromMajorVersion: number,
  toMajorVersion: number,
  steps = SCHEMA_STEPS,
): CalendarEvent {
  let upgraded = event;
  for (let v = fromMajorVersion; v < toMajorVersion; v++) {
    const step = steps.get(v + 1);
    if (step) {
      upgraded = step(upgraded);
    }
  }
  return upgraded as CalendarEvent;
}
