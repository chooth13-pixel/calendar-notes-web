import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toolbar, type View } from './Toolbar';

// The toolbar's links read the current address, so it opens inside a test router at the view's own address.
function showToolbar(view: View, date: string): void {
  render(
    <MemoryRouter initialEntries={[`/${view}/${date}`]}>
      <Toolbar view={view} date={date} />
    </MemoryRouter>,
  );
}

const link = (name: string) => screen.getByRole('link', { name });
const tabs = () => screen.getByRole('navigation', { name: 'Views' });

describe('Toolbar', () => {
  beforeEach(() => {
    // Reason: only the clock is faked; noon keeps the day the same in any zone.
    vi.useFakeTimers({
      toFake: ['Date'],
      now: new Date('2026-12-07T12:00:00'),
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it(`GIVEN today is Monday 2026-12-07
    WHEN the toolbar shows the day view on Wednesday 2026-12-09
    THEN its heading is the full date, the arrows link a day back and forward, and Today links to today's day view`, () => {
    // Arrange: the shared setup sets the clock

    // Act
    showToolbar('day', '2026-12-09');

    // Assert
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Wednesday 9 December 2026',
      }),
    ).toBeDefined();
    expect(link('Previous day').getAttribute('href')).toBe('/day/2026-12-08');
    expect(link('Next day').getAttribute('href')).toBe('/day/2026-12-10');
    expect(link('Today').getAttribute('href')).toBe('/day/2026-12-07');
  });

  it(`GIVEN today is Monday 2026-12-07
    WHEN the toolbar shows the week view on Wednesday 2026-12-09
    THEN its heading is the week's range, the arrows link a week back and forward, and Today links to today's week view`, () => {
    // Arrange: the shared setup sets the clock

    // Act
    showToolbar('week', '2026-12-09');

    // Assert
    expect(
      screen.getByRole('heading', { level: 1, name: '7 – 13 Dec 2026' }),
    ).toBeDefined();
    expect(link('Previous week').getAttribute('href')).toBe('/week/2026-12-02');
    expect(link('Next week').getAttribute('href')).toBe('/week/2026-12-16');
    expect(link('Today').getAttribute('href')).toBe('/week/2026-12-07');
  });

  it(`GIVEN today is Monday 2026-12-07
    WHEN the toolbar shows the month view on Wednesday 2026-12-09
    THEN its heading is the month, the arrows link a month back and forward from the same day, and Today links to today's month view`, () => {
    // Arrange: the shared setup sets the clock

    // Act
    showToolbar('month', '2026-12-09');

    // Assert
    expect(
      screen.getByRole('heading', { level: 1, name: 'December 2026' }),
    ).toBeDefined();
    expect(link('Previous month').getAttribute('href')).toBe(
      '/month/2026-11-09',
    );
    expect(link('Next month').getAttribute('href')).toBe('/month/2027-01-09');
    expect(link('Today').getAttribute('href')).toBe('/month/2026-12-07');
  });

  it(`GIVEN the month view on the 31st, 2027-01-31
    WHEN the toolbar shows its arrows
    THEN Next month lands on February's last day, 2027-02-28, and Previous month on 2026-12-31`, () => {
    // Arrange: the shared setup sets the clock

    // Act
    showToolbar('month', '2027-01-31');

    // Assert
    expect(link('Next month').getAttribute('href')).toBe('/month/2027-02-28');
    expect(link('Previous month').getAttribute('href')).toBe(
      '/month/2026-12-31',
    );
  });

  it.each([
    ['day', 'Day'],
    ['week', 'Week'],
    ['month', 'Month'],
  ] as const)(
    `GIVEN the %s view on 2026-12-09
    WHEN the toolbar shows its Day, Week and Month tabs
    THEN each tab keeps the shown date, and only the %s tab is marked as the current page`,
    (view, current) => {
      // Arrange: the shared setup sets the clock

      // Act
      showToolbar(view, '2026-12-09');

      // Assert
      const marked = within(tabs())
        .getAllByRole('link')
        .filter((tab) => tab.getAttribute('aria-current') === 'page')
        .map((tab) => tab.textContent);
      expect(marked).toEqual([current]);
      expect(
        within(tabs())
          .getAllByRole('link')
          .map((tab) => [tab.textContent, tab.getAttribute('href')]),
      ).toEqual([
        ['Day', '/day/2026-12-09'],
        ['Week', '/week/2026-12-09'],
        ['Month', '/month/2026-12-09'],
      ]);
    },
  );

  it(`GIVEN a menu given to the toolbar
    WHEN the toolbar shows
    THEN the menu sits at the header's right end, after the view tabs`, () => {
    // Arrange
    const menu = <button type="button">Data</button>;

    // Act
    render(
      <MemoryRouter initialEntries={['/day/2026-12-09']}>
        <Toolbar view="day" date="2026-12-09" menu={menu} />
      </MemoryRouter>,
    );

    // Assert
    const header = screen.getByRole('banner');
    expect(header.lastElementChild).toBe(
      screen.getByRole('button', { name: 'Data' }),
    );
    expect(tabs().nextElementSibling).toBe(header.lastElementChild);
  });
});
