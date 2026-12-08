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
    // Only the clock is faked; noon keeps the day the same in any zone.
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
    showToolbar('day', '2026-12-09');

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
    showToolbar('week', '2026-12-09');

    expect(
      screen.getByRole('heading', { level: 1, name: '7 – 13 Dec 2026' }),
    ).toBeDefined();
    expect(link('Previous week').getAttribute('href')).toBe('/week/2026-12-02');
    expect(link('Next week').getAttribute('href')).toBe('/week/2026-12-16');
    expect(link('Today').getAttribute('href')).toBe('/week/2026-12-07');
  });

  it.each([
    ['day', 'Day', 'Week'],
    ['week', 'Week', 'Day'],
  ] as const)(
    `GIVEN the %s view on 2026-12-09
    WHEN the toolbar shows its Day and Week tabs
    THEN both tabs keep the shown date, and only the %s tab is marked as the current page`,
    (view, current, other) => {
      showToolbar(view, '2026-12-09');

      const currentTab = within(tabs()).getByRole('link', { name: current });
      const otherTab = within(tabs()).getByRole('link', { name: other });
      expect(currentTab.getAttribute('aria-current')).toBe('page');
      expect(otherTab.getAttribute('aria-current')).toBeNull();
      expect(
        within(tabs()).getByRole('link', { name: 'Day' }).getAttribute('href'),
      ).toBe('/day/2026-12-09');
      expect(
        within(tabs()).getByRole('link', { name: 'Week' }).getAttribute('href'),
      ).toBe('/week/2026-12-09');
    },
  );
});
