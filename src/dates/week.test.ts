import { afterEach, describe, expect, it } from 'vitest';
import { weekDays } from './week';
import { mondayOf } from './utils';

const machineZone = process.env.TZ;

// Checks the move took effect, so a test can't quietly run in the machine's own zone.
function moveToZone(zone: string): void {
  process.env.TZ = zone;
  expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(zone);
}

// The furthest zones east and west of UTC, plus two with clock changes on different Sundays (London 25 October, New York 1 November 2026).
describe.each([
  'Pacific/Kiritimati',
  'Europe/London',
  'America/New_York',
  'Pacific/Pago_Pago',
])('the week in %s', (zone) => {
  afterEach(() => {
    if (machineZone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = machineZone;
    }
  });

  it.each([
    ['Monday', '2026-12-07', '2026-12-07'],
    ['Wednesday', '2026-12-09', '2026-12-07'],
    ['Sunday', '2026-12-13', '2026-12-07'],
    ['year end', '2027-01-01', '2026-12-28'],
    ['London clock change', '2026-10-25', '2026-10-19'],
    ['New York clock change', '2026-11-01', '2026-10-26'],
  ])(
    `GIVEN a date on a %s, %s
    WHEN its week is looked up
    THEN the week starts on Monday %s`,
    (_case, date, monday) => {
      // Arrange
      moveToZone(zone);

      // Act
      const start = mondayOf(date);

      // Assert
      expect(start).toBe(monday);
    },
  );

  it.each([
    [
      'across the year end',
      '2026-12-28',
      [
        '2026-12-28',
        '2026-12-29',
        '2026-12-30',
        '2026-12-31',
        '2027-01-01',
        '2027-01-02',
        '2027-01-03',
      ],
    ],
    [
      'ending on the London clock change',
      '2026-10-19',
      [
        '2026-10-19',
        '2026-10-20',
        '2026-10-21',
        '2026-10-22',
        '2026-10-23',
        '2026-10-24',
        '2026-10-25',
      ],
    ],
    [
      'ending on the New York clock change',
      '2026-10-26',
      [
        '2026-10-26',
        '2026-10-27',
        '2026-10-28',
        '2026-10-29',
        '2026-10-30',
        '2026-10-31',
        '2026-11-01',
      ],
    ],
  ])(
    `GIVEN the week %s, starting on %s
    WHEN its days are listed
    THEN they are Monday to Sunday, each once`,
    (_case, monday, days) => {
      // Arrange
      moveToZone(zone);

      // Act
      const listed = weekDays(monday);

      // Assert
      expect(listed).toEqual(days);
    },
  );
});
