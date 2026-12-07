import { type CalendarEvent } from './event-store';

type SchemaStep = (event: object) => object;

export const SCHEMA_STEPS = new Map<number, SchemaStep>();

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
