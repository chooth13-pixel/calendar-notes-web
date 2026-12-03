import { describe, expect, it } from 'vitest';
import { sampleEvents } from './sample-events';

const today = new Date(2027, 1, 10);

describe('sampleEvents', () => {
  it(`GIVEN today is 10 February 2027
    WHEN the sample events are made
    THEN every event falls in February 2027`, () => {
    // Arrange: today is set above.

    // Act
    const events = sampleEvents(today);

    // Assert
    expect(events.length).toBeGreaterThan(0);
    for (const event of events) {
      expect(event.date).toMatch(/^2027-02-(0[1-9]|1\d|2[0-8])$/);
    }
  });

  it(`GIVEN today is 10 February 2027
    WHEN the sample events are made
    THEN one day has more than 3 events`, () => {
    // Arrange: today is set above.

    // Act
    const events = sampleEvents(today);

    // Assert
    const perDay = new Map<string, number>();
    for (const event of events) {
      perDay.set(event.date, (perDay.get(event.date) ?? 0) + 1);
    }
    expect(Math.max(...perDay.values())).toBeGreaterThan(3);
  });

  it(`GIVEN today is 10 February 2027
    WHEN the sample events are made
    THEN at least one event is a holiday`, () => {
    // Arrange: today is set above.

    // Act
    const events = sampleEvents(today);

    // Assert
    expect(events.some((event) => event.isHoliday)).toBe(true);
  });
});
