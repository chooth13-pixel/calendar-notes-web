import { describe, expect, it } from 'vitest';
import { FALLBACK_SLOTS, fitEntries, slotsThatFit } from './fit-entries';

describe('slotsThatFit', () => {
  it.each([
    ['exactly 4 entries', 100, 22, 4, 4],
    ['4 entries and a bit', 110, 22, 4, 4],
    ['just under 4 entries', 99, 22, 4, 3],
    ['room for less than one entry', 10, 22, 4, 1],
  ])(
    `GIVEN a cell's list with room for %s, %ipx tall, entries %ipx tall and %ipx apart
    WHEN its slots are counted
    THEN %i entries fit`,
    (_case, available, entry, gap, slots) => {
      // Arrange: the sizes come from the case

      // Act
      const fitted = slotsThatFit(available, entry, gap);

      // Assert
      expect(fitted).toBe(slots);
    },
  );

  it(`GIVEN no entry to measure, as when there is no layout
    WHEN the slots are counted
    THEN the fallback of 3 titles and a "+N more" line is used`, () => {
    // Arrange
    const entryHeight = 0;

    // Act
    const fitted = slotsThatFit(100, entryHeight, 4);

    // Assert
    expect(fitted).toBe(FALLBACK_SLOTS);
  });
});

describe('fitEntries', () => {
  const events = ['One', 'Two', 'Three', 'Four', 'Five'];

  it.each([
    ['more slots than events', 6, events, 0],
    ['as many slots as events', 5, events, 0],
    ['one slot too few', 4, ['One', 'Two', 'Three'], 2],
    ['a single slot', 1, [], 5],
  ])(
    `GIVEN 5 events and %s, %i
    WHEN they are fitted into the cell
    THEN the titles shown are %j, then "+%i more" when above 0`,
    (_case, slots, shown, more) => {
      // Arrange: the events come from the shared list, the slots from the case

      // Act
      const fitted = fitEntries(events, slots);

      // Assert
      expect(fitted).toEqual({ shown, more });
    },
  );
});
