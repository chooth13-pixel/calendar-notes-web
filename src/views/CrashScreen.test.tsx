import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CrashBoundary, CrashScreen } from './CrashScreen';

const brokenPart = new Error('Broken part');

// Stands in for any part of the page that breaks while drawing.
const Broken = (): never => {
  throw brokenPart;
};

describe('CrashScreen', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['Date'],
      now: new Date('2026-12-07T12:00:00'),
    });
    window.history.replaceState(null, '', '/week/2026-12-09');
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it(`GIVEN the crash message shows
    WHEN Reload is clicked
    THEN the page reloads`, () => {
    // Arrange
    const reload = vi.fn();
    render(<CrashScreen reload={reload} />);

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));

    // Assert
    expect(reload).toHaveBeenCalledOnce();
  });

  it(`GIVEN today is Monday 2026-12-07 and the page is a week view
    WHEN the crash message shows
    THEN Go to today links to today's week view`, () => {
    // Arrange: the shared setup sets the clock and the address

    // Act
    render(<CrashScreen />);

    // Assert
    expect(
      screen.getByRole('link', { name: 'Go to today' }).getAttribute('href'),
    ).toBe('/week/2026-12-07');
  });
});

describe('CrashBoundary', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it(`GIVEN a part of the page that breaks while drawing
    WHEN the page shows
    THEN the error is logged to the console`, () => {
    // Arrange
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    // Act
    render(
      <CrashBoundary>
        <Broken />
      </CrashBoundary>,
    );

    // Assert
    expect(log.mock.calls.flat()).toContain(brokenPart);
  });
});
