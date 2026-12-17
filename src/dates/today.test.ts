import { afterEach, describe, expect, it, vi } from 'vitest';
import { today } from './today';

const machineZone = process.env.TZ;

// Checks the move took effect, so a test can't quietly run in the machine's own zone.
function moveToZone(zone: string): void {
  process.env.TZ = zone;
  expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(zone);
}

describe('today', () => {
  afterEach(() => {
    vi.useRealTimers();
    if (machineZone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = machineZone;
    }
  });

  // Reason: 23:30 UTC on 7 December is already 8 December east of UTC and still 7 December west of it, so a UTC-based answer fails in one of the zones.
  it.each([
    ['Pacific/Kiritimati', '2026-12-08'],
    ['Europe/London', '2026-12-07'],
    ['America/New_York', '2026-12-07'],
    ['Pacific/Pago_Pago', '2026-12-07'],
  ])(
    `GIVEN the clock reads 23:30 UTC on 2026-12-07
    WHEN the browser's zone is %s
    THEN today is %s`,
    (zone, expected) => {
      // Arrange
      vi.useFakeTimers({ now: new Date('2026-12-07T23:30:00Z') });
      moveToZone(zone);

      // Act
      const shown = today();

      // Assert
      expect(shown).toBe(expected);
    },
  );

  // Reason: 03:00 UTC on 8 December is still the evening of 7 December in New York, the case a UTC date gets wrong.
  it(`GIVEN the clock reads 03:00 UTC on 2026-12-08
    WHEN the browser's zone is America/New_York
    THEN today is 2026-12-07`, () => {
    // Arrange
    vi.useFakeTimers({ now: new Date('2026-12-08T03:00:00Z') });
    moveToZone('America/New_York');

    // Act
    const shown = today();

    // Assert
    expect(shown).toBe('2026-12-07');
  });
});
