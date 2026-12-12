import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes, useParams } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type EventStore } from '../data/event-store';
import { EventStoreContext } from '../hooks/event-store-context';
import { Frame } from './Frame';
import { NoticeProvider } from './NoticeBanner';

// Stands in for a screen with a bug that shows only on Wednesday 9 December.
const ScreenBrokenOnTheNinth = () => {
  const { date } = useParams();
  if (date === '2026-12-09') throw new Error('Broken screen');
  return <p>{`Screen for ${date}`}</p>;
};

function openAt(address: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EventStoreContext.Provider value={{} as EventStore}>
        <NoticeProvider>
          <MemoryRouter initialEntries={[address]}>
            <Routes>
              <Route element={<Frame />}>
                <Route path="/day/:date" element={<ScreenBrokenOnTheNinth />} />
              </Route>
            </Routes>
          </MemoryRouter>
        </NoticeProvider>
      </EventStoreContext.Provider>
    </QueryClientProvider>,
  );
}

const screenArea = () => screen.getByRole('main');

describe('Frame', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['Date'],
      now: new Date('2026-12-07T12:00:00'),
    });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it(`GIVEN a screen that breaks while drawing Wednesday 9 December
    WHEN the day view of that day opens
    THEN the crash message shows in the screen area
    AND the toolbar above it still shows the day with its links`, () => {
    // Arrange: the stand-in screen breaks on the 9th

    // Act
    openAt('/day/2026-12-09');

    // Assert
    expect(within(screenArea()).getByRole('alert').textContent).toMatch(
      'Something went wrong.',
    );
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Wednesday 9 December 2026',
      }),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Next day' })).toBeTruthy();
  });

  it(`GIVEN the crash message shows for Wednesday 9 December
    WHEN Next day is clicked in the toolbar
    THEN the crash message clears and Thursday's screen shows`, () => {
    // Arrange
    openAt('/day/2026-12-09');

    // Act
    fireEvent.click(screen.getByRole('link', { name: 'Next day' }));

    // Assert
    expect(within(screenArea()).queryByRole('alert')).toBeNull();
    expect(screen.getByText('Screen for 2026-12-10')).toBeTruthy();
  });
});
