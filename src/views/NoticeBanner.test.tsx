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

const onReload = vi.fn();

// Stands in for the component that raises the update notice once a new version is waiting.
const UpdateRaiser = () => {
  const { show } = useNotice();
  return (
    <button
      type="button"
      onClick={() =>
        show('A new version is ready.', {
          kind: 'update',
          action: { label: 'Reload', run: onReload },
        })
      }
    >
      Raise update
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
          <UpdateRaiser />
        </section>
      </main>
    </NoticeProvider>,
  );

describe('NoticeBanner', () => {
  afterEach(() => {
    cleanup();
    onReload.mockClear();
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

  it(`GIVEN no notice is on show
    WHEN the update notice is raised
    THEN the banner shows it as a status, not an alert, with a Reload button`, () => {
    // Arrange
    renderPage();

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Raise update' }));

    // Assert
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('status').textContent).toMatch(
      'A new version is ready.',
    );
    expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy();
  });

  it(`GIVEN the update notice shows
    WHEN Reload is clicked
    THEN its action runs once`, () => {
    // Arrange
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Raise update' }));

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));

    // Assert
    expect(onReload).toHaveBeenCalledOnce();
  });

  it(`GIVEN the update notice shows
    WHEN an error is raised
    THEN the error covers the update notice`, () => {
    // Arrange
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Raise update' }));

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Raise Disk full' }));

    // Assert
    expect(screen.getByRole('alert').textContent).toMatch('Disk full');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it(`GIVEN an error covers the update notice
    WHEN the error's × button is clicked
    THEN the update notice shows again, with Reload`, () => {
    // Arrange
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Raise update' }));
    fireEvent.click(screen.getByRole('button', { name: 'Raise Disk full' }));

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Close notice' }));

    // Assert
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('status').textContent).toMatch(
      'A new version is ready.',
    );
    expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy();
  });

  it(`GIVEN an error shows
    WHEN the update notice is raised
    THEN the update notice replaces the error`, () => {
    // Arrange
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Raise Disk full' }));

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Raise update' }));

    // Assert
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('status').textContent).toMatch(
      'A new version is ready.',
    );
  });

  it(`GIVEN only the update notice shows
    WHEN its × button is clicked
    THEN no notice shows`, () => {
    // Arrange
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Raise update' }));

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Close notice' }));

    // Assert
    expect(screen.queryByRole('status')).toBeNull();
  });

  it(`GIVEN no notice is on show
    WHEN an error notice is raised
    THEN it offers no action button`, () => {
    // Arrange
    renderPage();

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Raise Disk full' }));

    // Assert
    expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull();
  });
});
