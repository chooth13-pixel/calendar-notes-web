export const FALLBACK_SLOTS = 4;

export const slotsThatFit = (
  available: number,
  entryHeight: number,
  gap: number,
): number =>
  entryHeight > 0
    ? Math.max(1, Math.floor((available + gap) / (entryHeight + gap)))
    : FALLBACK_SLOTS;

export const fitEntries = <T>(
  events: T[],
  slots: number,
): { shown: T[]; more: number } => {
  if (events.length <= slots) return { shown: events, more: 0 };
  const shown = events.slice(0, Math.max(0, slots - 1));
  return { shown, more: events.length - shown.length };
};
