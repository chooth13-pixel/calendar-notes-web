import { describe, expect, it } from 'vitest';
import { monthDays } from '../dates/month';
import { sampleEvents } from './sample-events';

const today = new Date(2027, 1, 10);

describe('sampleEvents', () => {
  // Reason: a week across the year end, so a sample set tied to the month or year would fail.
  it(`GIVEN today is Thursday 31 December 2026
    WHEN the sample events are made
    THEN every day of its week, Monday 28 December to Sunday 3 January, has events
    AND each other week of its month grid, Monday 30 November to Sunday 10 January, has some
    AND no event falls outside that grid`, () => {
    // Arrange
    const yearEnd = new Date(2026, 11, 31);

    // Act
    const events = sampleEvents(yearEnd);

    // Assert
    const days = new Set(events.map((event) => event.date));
    for (const day of [
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]) {
      expect(days.has(day)).toBe(true);
    }
    const grid = monthDays('2026-12-31');
    for (let week = 0; week < 6; week++) {
      const weekDays = grid.slice(week * 7, week * 7 + 7);
      expect(weekDays.some((day) => days.has(day))).toBe(true);
    }
    expect([...days].every((day) => grid.includes(day))).toBe(true);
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
