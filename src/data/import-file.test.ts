import { describe, expect, it } from 'vitest';
import { SCHEMA_VERSION } from './event-store';
import { ImportError, readImport } from './import-file';

const goodEvent = {
  id: 'a1',
  title: 'Dentist',
  date: '2026-12-11',
  isHoliday: false,
  color: '#2563eb',
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

const fileWith = (events: object[]) =>
  JSON.stringify({
    schemaVersion: SCHEMA_VERSION,
    exportedAt: '2026-12-10T09:30:00.000Z',
    events,
  });

describe('readImport', () => {
  it.each([
    ['text that is not JSON', 'not json {'],
    [
      'JSON with no events list',
      JSON.stringify({ schemaVersion: SCHEMA_VERSION }),
    ],
    ['JSON with no schema version', JSON.stringify({ events: [goodEvent] })],
    ['an event with no id', fileWith([{ ...goodEvent, id: undefined }])],
    [
      'an event whose title is only spaces',
      fileWith([{ ...goodEvent, title: '   ' }]),
    ],
    [
      'an event on a day that does not exist',
      fileWith([{ ...goodEvent, date: '2026-02-30' }]),
    ],
    [
      'an event whose holiday mark is not true or false',
      fileWith([{ ...goodEvent, isHoliday: 'yes' }]),
    ],
    [
      'an event whose color is not text',
      fileWith([{ ...goodEvent, color: 42 }]),
    ],
    [
      'an event with a timestamp that is not a time',
      fileWith([{ ...goodEvent, updatedAt: 'yesterday' }]),
    ],
    [
      'an event whose created time is not a time',
      fileWith([{ ...goodEvent, createdAt: 'last week' }]),
    ],
    [
      'a good event and then a bad one',
      fileWith([goodEvent, { ...goodEvent, id: 'b2', date: '' }]),
    ],
  ])(
    `GIVEN a file holding %s
    WHEN it is read for import
    THEN it is refused with an import error`,
    (_given, text: string) => {
      // Arrange
      const fileText = text;

      // Act
      const read = () => readImport(fileText);

      // Assert
      expect(read).toThrow(ImportError);
    },
  );

  it(`GIVEN a file whose second event is on a day that does not exist
    WHEN it is read for import
    THEN the import error names event 2`, () => {
    // Arrange
    const badEvent = { ...goodEvent, id: 'b2', date: '2026-02-30' };
    const fileText = fileWith([goodEvent, badEvent]);

    // Act
    const read = () => readImport(fileText);

    // Assert
    expect(read).toThrow(/event 2\b/i);
  });

  it(`GIVEN a file from this schema version holding two good events
    AND one has spaces around its title and notes
    WHEN it is read for import
    THEN both events come back
    AND the spaces are trimmed`, () => {
    // Arrange
    const holiday = {
      ...goodEvent,
      id: 'b2',
      title: '  Christmas Day ',
      date: '2026-12-25',
      isHoliday: true,
      notes: ' Lunch at noon  ',
    };
    const fileText = fileWith([goodEvent, holiday]);

    // Act
    const events = readImport(fileText);

    // Assert
    expect(events).toEqual([
      goodEvent,
      { ...holiday, title: 'Christmas Day', notes: 'Lunch at noon' },
    ]);
  });

  it(`GIVEN an app at schema 2.0 with a major-2 step that renames holiday to isHoliday
    AND a file from schema 1.4 holding an event with the old holiday field
    WHEN it is read for import
    THEN the event comes back upgraded to the app's schema`, () => {
    // Arrange
    const steps = new Map<number, (event: object) => object>([
      [
        2,
        (event: object) => {
          const { holiday, ...rest } = event as { holiday: boolean };
          return { ...rest, isHoliday: holiday };
        },
      ],
    ]);
    const oldEvent = { ...goodEvent, isHoliday: undefined, holiday: true };
    const fileText = JSON.stringify({
      schemaVersion: '1.4',
      exportedAt: '2026-12-10T09:30:00.000Z',
      events: [oldEvent],
    });

    // Act
    const events = readImport(fileText, '2.0', steps);

    // Assert
    expect(events).toEqual([{ ...goodEvent, isHoliday: true }]);
  });

  it(`GIVEN an app at schema 1.0
    AND a file from schema 1.3 holding an event with a startTime field this app doesn't know
    WHEN it is read for import
    THEN the event comes back with its startTime kept`, () => {
    // Arrange
    const newerEvent = { ...goodEvent, startTime: '09:30' };
    const fileText = JSON.stringify({
      schemaVersion: '1.3',
      exportedAt: '2026-12-10T09:30:00.000Z',
      events: [newerEvent],
    });

    // Act
    const events = readImport(fileText, '1.0');

    // Assert
    expect(events).toEqual([newerEvent]);
  });

  it(`GIVEN a file holding an event with no color and no notes
    WHEN it is read for import
    THEN the event comes back unchanged`, () => {
    // Arrange
    const plainEvent = { ...goodEvent, color: undefined };
    const fileText = fileWith([plainEvent]);

    // Act
    const events = readImport(fileText);

    // Assert
    expect(events).toEqual([plainEvent]);
  });
});
