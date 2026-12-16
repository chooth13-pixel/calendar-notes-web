import { useLayoutEffect, useState, type RefObject } from 'react';
import { FALLBACK_SLOTS, slotsThatFit } from '../views/fit-entries';

/**
 * Counts how many one-line entries fit in the grid's cell lists, measuring the first list and the first entry, again whenever the grid resizes or its content changes.
 *
 * Reason: all the month grid's rows share one height, so one list stands for all.
 * @example const slots = useFittingSlots(gridRef, monthEvents);
 */
export const useFittingSlots = (
  grid: RefObject<HTMLElement | null>,
  content: unknown,
): number => {
  const [slots, setSlots] = useState(FALLBACK_SLOTS);

  useLayoutEffect(() => {
    const element = grid.current;
    if (!element || typeof ResizeObserver === 'undefined') return;

    const measure = () => {
      const list = element.querySelector('ul');
      const entry = element.querySelector('li');
      if (!list || !entry) return;
      const style = getComputedStyle(list);
      const available =
        list.clientHeight -
        parseFloat(style.paddingTop) -
        parseFloat(style.paddingBottom);
      const gap = parseFloat(style.rowGap) || 0;
      setSlots(
        slotsThatFit(available, entry.getBoundingClientRect().height, gap),
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [grid, content]);

  return slots;
};
