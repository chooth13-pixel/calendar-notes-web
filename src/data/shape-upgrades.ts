import { CalendarEvent, SHAPE_VERSION } from './event-store';

type ShapeStep = (event: object) => object;

export const SHAPE_STEPS = new Map<number, ShapeStep>([
  [1, (event) => ({ ...event, isHoliday: false })],
]);

export function upgradeEvent(
  event: object,
  fromVersion: number,
  toVersion = SHAPE_VERSION,
  steps = SHAPE_STEPS,
): CalendarEvent {
  let upgraded = event;
  for (let version = fromVersion; version < toVersion; version++) {
    const step = steps.get(version);
    if (!step) {
      throw new Error(`No shape step from version ${version}`);
    }
    upgraded = step(upgraded);
  }
  return upgraded as CalendarEvent;
}
