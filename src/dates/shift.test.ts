import { afterEach, describe, expect, it } from 'vitest';
import { shiftDate, shiftMonth } from './shift';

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
])('the arrows in %s', (zone) => {
  afterEach(() => {
    if (machineZone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = machineZone;
    }
  });

  it.each([
    ['a day forward', '2026-12-09', 1, '2026-12-10'],
    ['a day back', '2026-12-09', -1, '2026-12-08'],
    ['a week forward', '2026-12-09', 7, '2026-12-16'],
    ['a week back', '2026-12-09', -7, '2026-12-02'],
    ['a day forward across a month end', '2026-11-30', 1, '2026-12-01'],
    ['a day back across a year end', '2027-01-01', -1, '2026-12-31'],
    ['a week forward across a year end', '2026-12-28', 7, '2027-01-04'],
    ['a week back across a month end', '2026-12-03', -7, '2026-11-26'],
    [
      'a day forward over the London clock change',
      '2026-10-24',
      1,
      '2026-10-25',
    ],
    [
      'a week forward over the New York clock change',
      '2026-10-26',
      7,
      '2026-11-02',
    ],
  ])(
    `GIVEN the date to move %s from %s
    WHEN it is moved by %i days
    THEN it lands on %s`,
    (_case, date, days, expected) => {
      // Arrange
      moveToZone(zone);

      // Act
      const landed = shiftDate(date, days);

      // Assert
      expect(landed).toBe(expected);
    },
  );

  it.each([
    ['a month forward', '2026-12-09', 1, '2027-01-09'],
    ['a month back', '2026-12-09', -1, '2026-11-09'],
    ['a month forward from the 31st', '2027-01-31', 1, '2027-02-28'],
    ['a month back from the 31st', '2026-03-31', -1, '2026-02-28'],
    ['a month forward into a leap February', '2028-01-31', 1, '2028-02-29'],
    [
      'a month forward over the London clock change',
      '2026-10-25',
      1,
      '2026-11-25',
    ],
  ])(
    `GIVEN the date to move %s from %s
    WHEN it is moved by %i months
    THEN it lands on %s`,
    (_case, date, months, expected) => {
      // Arrange
      moveToZone(zone);

      // Act
      const landed = shiftMonth(date, months);

      // Assert
      expect(landed).toBe(expected);
    },
  );
});
