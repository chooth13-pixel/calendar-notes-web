import { describe, expect, it } from 'vitest';
import type { CalendarEvent } from './event-store';
import { holidaysFirst } from './holidays-first';

const event = (title: string, isHoliday: boolean): CalendarEvent => ({
  id: title,
  title,
  date: '2026-12-25',
  isHoliday,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
});

describe('holidaysFirst', () => {
  it(`GIVEN a day's events with holidays and other events mixed
    WHEN they are put holidays first
    THEN the holidays come first and each group keeps its order`, () => {
    // Arrange
    const events = [
      event('Breakfast', false),
      event('Christmas Day', true),
      event('Call home', false),
      event('Bank Holiday', true),
    ];

    // Act
    const ordered = holidaysFirst(events);

    // Assert
    expect(ordered.map((e) => e.title)).toEqual([
      'Christmas Day',
      'Bank Holiday',
      'Breakfast',
      'Call home',
    ]);
  });
});
