import { describe, expect, it } from 'vitest';
import { SCHEMA_VERSION, type CalendarEvent } from './event-store';
import { buildExport, exportFileName } from './export-file';

const now = new Date('2026-12-10T09:30:00.000Z');

const plainEvent: CalendarEvent = {
  id: 'a1',
  title: 'Dentist',
  date: '2026-12-11',
  isHoliday: false,
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

const fullEvent: CalendarEvent = {
  id: 'b2',
  title: 'Christmas Day',
  date: '2026-12-25',
  isHoliday: true,
  notes: 'Lunch at noon',
  color: '#dc2626',
  createdAt: '2026-12-02T08:00:00.000Z',
  updatedAt: '2026-12-03T08:00:00.000Z',
};

describe('buildExport', () => {
  it.each([
    ['no stored events', 'an empty events list', []],
    ['two stored events', 'both events', [plainEvent, fullEvent]],
  ])(
    `GIVEN %s
    WHEN the export is built and saved as JSON
    THEN the file is one wrapper with the schema version, the export time and %s`,
    (_given, _then, events: CalendarEvent[]) => {
      // Arrange
      const exportTime = now;

      // Act
      const text = JSON.stringify(buildExport(events, exportTime));

      // Assert
      expect(JSON.parse(text)).toEqual({
        schemaVersion: SCHEMA_VERSION,
        exportedAt: '2026-12-10T09:30:00.000Z',
        events,
      });
    },
  );

  it(`GIVEN an event with notes, a color and the holiday mark
    WHEN the export is built and saved as JSON
    THEN those fields come through unchanged`, () => {
    // Arrange
    const events = [fullEvent];

    // Act
    const text = JSON.stringify(buildExport(events, now));

    // Assert
    const [saved] = (JSON.parse(text) as { events: CalendarEvent[] }).events;
    expect(saved).toEqual(fullEvent);
  });
});

describe('exportFileName', () => {
  it(`GIVEN the date 2026-12-10
    WHEN the export file is named
    THEN its name is calendar-notes-2026-12-10.json`, () => {
    // Arrange
    const date = '2026-12-10';

    // Act
    const name = exportFileName(date);

    // Assert
    expect(name).toBe('calendar-notes-2026-12-10.json');
  });
});
