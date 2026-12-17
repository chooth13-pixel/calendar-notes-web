import { afterEach, describe, expect, it } from 'vitest';
import { monthDays } from './month';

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
])('the month grid in %s', (zone) => {
  afterEach(() => {
    if (machineZone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = machineZone;
    }
  });

  it.each([
    ['across the year end', '2026-12-09', '2026-11-30', '2027-01-10'],
    ['from its last day', '2026-12-31', '2026-11-30', '2027-01-10'],
    ['over both clock changes', '2026-10-15', '2026-09-28', '2026-11-08'],
    ['starting on a Monday', '2026-06-01', '2026-06-01', '2026-07-12'],
  ])(
    `GIVEN a month %s, shown from %s
    WHEN its grid is listed
    THEN it holds 42 days in order, each once, from Monday %s to Sunday %s`,
    (_case, date, first, last) => {
      // Arrange
      moveToZone(zone);

      // Act
      const days = monthDays(date);

      // Assert
      // Reason: 42 distinct dates in order, from first to last, which are 41 days apart, leave no room for a gap.
      expect(days).toHaveLength(42);
      expect(new Set(days).size).toBe(42);
      expect(days).toEqual([...days].sort());
      expect(days[0]).toBe(first);
      expect(days[41]).toBe(last);
    },
  );
});
