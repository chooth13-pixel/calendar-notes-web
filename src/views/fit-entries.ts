/**
 * The slots a month cell gets when there is no layout to measure, as in tests: 3 titles and a "+N more" line.
 */
export const FALLBACK_SLOTS = 4;

/**
 * Counts how many one-line entries fit in a list of the given height, with the given gap between entries. It is at least 1, or {@link FALLBACK_SLOTS} when the entry has no height.
 * @example slotsThatFit(100, 22, 4) // 4
 */
export const slotsThatFit = (
  available: number,
  entryHeight: number,
  gap: number,
): number =>
  entryHeight > 0
    ? Math.max(1, Math.floor((available + gap) / (entryHeight + gap)))
    : FALLBACK_SLOTS;

/**
 * Splits a cell's events into those shown and the count behind "+N more"; the "+N more" line takes a slot of its own.
 * @example fitEntries(events, 4) // { shown: events.slice(0, 3), more: events.length - 3 }
 */
export const fitEntries = <T>(
  events: T[],
  slots: number,
): { shown: T[]; more: number } => {
  if (events.length <= slots) return { shown: events, more: 0 };
  const shown = events.slice(0, Math.max(0, slots - 1));
  return { shown, more: events.length - shown.length };
};
