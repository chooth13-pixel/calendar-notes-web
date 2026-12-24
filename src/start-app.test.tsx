import { act, fireEvent, screen } from '@testing-library/react';
import { type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startApp } from './start-app';

const failingOpen = () => () =>
  Promise.reject(new Error('Upgrade step failed'));

describe('startApp', () => {
  let container: HTMLElement;
  let root: Root;

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    container = document.createElement('div');
    document.body.append(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
  });

  it(`GIVEN the stored events can't be opened
    WHEN the app starts
    THEN the crash screen shows instead of an empty page`, async () => {
    // Arrange
    const openStore = failingOpen();

    // Act
    root = await act(() => startApp(container, { openStore }));

    // Assert
    expect(
      screen.getByRole('heading', { name: 'Something went wrong.' }),
    ).toBeTruthy();
  });

  it(`GIVEN the stored events can't be opened
    WHEN the app starts
    THEN the screen says the events are still stored`, async () => {
    // Arrange
    const openStore = failingOpen();

    // Act
    root = await act(() => startApp(container, { openStore }));

    // Assert
    expect(screen.getByRole('alert').textContent).toMatch(
      'Your events are safe.',
    );
  });

  it(`GIVEN the crash screen shows because the stored events can't be opened
    WHEN Reload is clicked
    THEN the page reloads to open the events again`, async () => {
    // Arrange
    const openStore = failingOpen();
    const reload = vi.fn();
    root = await act(() => startApp(container, { openStore, reload }));

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));

    // Assert
    expect(reload).toHaveBeenCalledOnce();
  });
});
