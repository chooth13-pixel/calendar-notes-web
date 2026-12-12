import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { type EventStore } from '../data/event-store';
import { EventStoreContext } from '../hooks/event-store-context';
import { NewEventButton } from './NewEventButton';

function showButton(date: string): void {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EventStoreContext.Provider value={{} as EventStore}>
        <NewEventButton date={date} />
      </EventStoreContext.Provider>
    </QueryClientProvider>,
  );
}

const newEvent = () => screen.getByRole('button', { name: 'New event' });

describe('NewEventButton', () => {
  afterEach(() => {
    cleanup();
  });

  it(`GIVEN the New event button for Wednesday 9 December
    WHEN the user presses it
    THEN the add form opens for Wed 9 Dec`, () => {
    // Arrange
    showButton('2026-12-09');

    // Act
    fireEvent.click(newEvent());

    // Assert
    expect(
      within(screen.getByRole('dialog')).getByRole('heading', {
        name: 'New event on Wed 9 Dec',
      }),
    ).toBeDefined();
  });

  it(`GIVEN the add form opened from the New event button
    WHEN the user presses Cancel
    THEN the form closes`, () => {
    // Arrange
    showButton('2026-12-09');
    fireEvent.click(newEvent());

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    // Assert
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
