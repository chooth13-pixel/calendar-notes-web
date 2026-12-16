import { dateToString } from './utils';

/**
 * Returns today's date as `YYYY-MM-DD`, in the browser's time zone.
 * @example today() // '2026-12-09'
 */
export const today = (): string => dateToString(new Date());
