import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NoticeBanner, NoticeProvider, useNotice } from './NoticeBanner';

// Stands in for any component deep in the page that raises a notice.
const Raiser = ({ message }: { message: string }) => {
  const { show } = useNotice();
  return (
    <button type="button" onClick={() => show(message)}>
      {`Raise ${message}`}
    </button>
  );
};

const renderPage = () =>
  render(
    <NoticeProvider>
      <NoticeBanner />
      <main>
        <section>
          <Raiser message="Disk full" />
          <Raiser message="Bad file" />
        </section>
      </main>
    </NoticeProvider>,
  );

describe('NoticeBanner', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it(`GIVEN no notice is on show
    WHEN a component deep in the page raises "Disk full"
    THEN the banner shows "Disk full" as an alert`, () => {
    // Arrange
    renderPage();
    expect(screen.queryByRole('alert')).toBeNull();

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Raise Disk full' }));

    // Assert
    expect(screen.getByRole('alert').textContent).toMatch('Disk full');
  });

  it(`GIVEN the banner shows a notice
    WHEN its × button is clicked
    THEN the banner hides`, () => {
    // Arrange
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Raise Disk full' }));

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Close notice' }));

    // Assert
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it(`GIVEN the banner shows "Disk full"
    WHEN "Bad file" is raised
    THEN one banner shows, with "Bad file" only`, () => {
    // Arrange
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Raise Disk full' }));

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Raise Bad file' }));

    // Assert
    const alerts = screen.getAllByRole('alert');
    expect(alerts).toHaveLength(1);
    expect(alerts[0].textContent).toMatch('Bad file');
    expect(alerts[0].textContent).not.toMatch('Disk full');
  });

  it(`GIVEN the banner shows a notice
    WHEN ten minutes pass
    THEN the banner still shows`, () => {
    // Arrange
    vi.useFakeTimers();
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Raise Disk full' }));

    // Act
    act(() => vi.advanceTimersByTime(10 * 60 * 1000));

    // Assert
    expect(screen.getByRole('alert').textContent).toMatch('Disk full');
  });
});
