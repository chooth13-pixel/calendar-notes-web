import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CalendarEvent } from '../data/event-store';
import { EventCard } from './EventCard';

const event: CalendarEvent = {
  id: 'team-lunch',
  title: 'Team lunch',
  date: '2026-12-07',
  isHoliday: false,
  createdAt: '2026-12-01T09:00:00.000Z',
  updatedAt: '2026-12-01T09:00:00.000Z',
};

describe('EventCard', () => {
  afterEach(() => {
    cleanup();
  });

  it(`GIVEN an event
    WHEN its card shows
    THEN the card is named by the event's title`, () => {
    // Arrange: the shared event

    // Act
    render(<EventCard event={event} onEdit={vi.fn()} />);

    // Assert
    expect(screen.getByRole('article', { name: 'Team lunch' })).toBeDefined();
  });

  // Reason: a label, not only a colour, so the difference also reaches screen readers and colour-blind users.
  it(`GIVEN a holiday and an ordinary event
    WHEN their cards show
    THEN only the holiday's card is marked "Holiday"`, () => {
    // Arrange
    const holidayEvent = {
      ...event,
      id: 'new-year',
      title: 'New Year',
      isHoliday: true,
    };

    // Act
    render(
      <>
        <EventCard event={holidayEvent} onEdit={vi.fn()} />
        <EventCard event={event} onEdit={vi.fn()} />
      </>,
    );

    // Assert
    const holiday = screen.getByRole('article', { name: 'New Year' });
    const ordinary = screen.getByRole('article', { name: 'Team lunch' });
    expect(within(holiday).queryByText('Holiday')).not.toBeNull();
    expect(within(ordinary).queryByText('Holiday')).toBeNull();
  });

  // Reason: jsdom draws no layout, so this checks the whole title is there and nothing asks the browser to cut it short; the wrapping itself is checked by eye.
  it(`GIVEN an event with a long title
    WHEN its card shows
    THEN the whole title shows, with nothing cutting it short`, () => {
    // Arrange
    const title =
      'Quarterly planning with the whole team, followed by dinner at the place near the station';

    // Act
    render(<EventCard event={{ ...event, title }} onEdit={vi.fn()} />);

    // Assert
    const card = screen.getByRole('article', { name: title });
    expect(card.textContent).toContain(title);
    expect(card.innerHTML).not.toMatch(
      /truncate|line-clamp|text-ellipsis|whitespace-nowrap/,
    );
  });

  it(`GIVEN an event's card
    WHEN the user clicks the event's title
    THEN the card asks to edit the event`, () => {
    // Arrange
    const onEdit = vi.fn();
    render(<EventCard event={event} onEdit={onEdit} />);

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Team lunch' }));

    // Assert
    expect(onEdit).toHaveBeenCalledOnce();
  });
});
