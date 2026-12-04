import { describe, expect, it } from 'vitest';
import { upgradeEvent } from './schema-upgrades';

// Steps at majors 2 and 4, added out of order, with no step for major 3; the major-4 step builds on the major-2 field, so the order they run in shows.
const steps = new Map<number, (event: object) => object>([
  [
    4,
    (event: object) => ({
      ...event,
      label: `${(event as { tag: string }).tag}!`,
    }),
  ],
  [2, (event: object) => ({ ...event, tag: 'personal' })],
]);

describe('upgradeEvent', () => {
  it(`GIVEN steps for majors 2 and 4, added out of order, and none for major 3
    WHEN an event is upgraded from major 1 to major 4
    THEN the major-2 step runs, then the major-4 step`, () => {
    // Arrange
    const event = { id: 'event-1' };

    // Act
    const upgraded = upgradeEvent(event, 1, 4, steps);

    // Assert
    expect(upgraded).toEqual({
      id: 'event-1',
      tag: 'personal',
      label: 'personal!',
    });
  });

  it(`GIVEN steps for majors 2 and 4
    WHEN an event is upgraded from major 2 to major 4
    THEN only the major-4 step runs`, () => {
    // Arrange
    const event = { id: 'event-1', tag: 'work' };

    // Act
    const upgraded = upgradeEvent(event, 2, 4, steps);

    // Assert
    expect(upgraded).toEqual({ id: 'event-1', tag: 'work', label: 'work!' });
  });
});
