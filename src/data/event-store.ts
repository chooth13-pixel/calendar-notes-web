export const SHAPE_VERSION = 2;

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  isHoliday: boolean;
  notes?: string;
  color?: string;
  createdAt: string;
  updatedAt: string;
}

export type NewEvent = Omit<
  CalendarEvent,
  'id' | 'createdAt' | 'updatedAt' | 'isHoliday'
> & { isHoliday?: boolean };

// Reads and writes events. The app picks one store, so an online version can replace the browser one later.
export interface EventStore {
  add(event: NewEvent): Promise<CalendarEvent>;
  get(id: string): Promise<CalendarEvent | undefined>;
  list(): Promise<CalendarEvent[]>;
  update(id: string, changes: Partial<NewEvent>): Promise<CalendarEvent>;
  delete(id: string): Promise<void>;
  clear(): Promise<void>;
}
