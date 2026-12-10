import { describe, expect, it } from 'vitest';
import { dayLabel, monthLabel, weekLabel } from './labels';

describe('the day label', () => {
  it.each([
    ['2026-12-09', 'Wednesday 9 December 2026'],
    ['2027-01-01', 'Friday 1 January 2027'],
  ])(
    `GIVEN the day view on %s
    WHEN its label is made
    THEN it reads "%s"`,
    (date, label) => {
      // Arrange: the date comes from the case

      // Act
      const shown = dayLabel(date);

      // Assert
      expect(shown).toBe(label);
    },
  );
});

describe('the week label', () => {
  it.each([
    ['within one month', '2026-12-09', '7 – 13 Dec 2026'],
    ['across two months', '2026-12-03', '30 Nov – 6 Dec 2026'],
    ['across two years', '2027-01-01', '28 Dec 2026 – 3 Jan 2027'],
  ])(
    `GIVEN the week view on a week %s, holding %s
    WHEN its label is made
    THEN it reads "%s"`,
    (_case, date, label) => {
      // Arrange: the date comes from the case

      // Act
      const shown = weekLabel(date);

      // Assert
      expect(shown).toBe(label);
    },
  );
});

describe('the month label', () => {
  it.each([
    ['from its first day', '2026-12-01', 'December 2026'],
    ['from its last day', '2026-12-31', 'December 2026'],
    ['in a new year', '2027-01-15', 'January 2027'],
  ])(
    `GIVEN the month view on a month shown %s, %s
    WHEN its label is made
    THEN it reads "%s"`,
    (_case, date, label) => {
      // Arrange: the date comes from the case

      // Act
      const shown = monthLabel(date);

      // Assert
      expect(shown).toBe(label);
    },
  );
});
