import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IndexedDbEventStore } from './data/indexeddb-event-store';
import App from './App';

describe('App', () => {
  beforeEach(() => {
    // A fresh database per test, so no test sees another test's events.
    globalThis.indexedDB = new IDBFactory();
    // Only the clock is faked, so the store's and Testing Library's own timers still run.
    vi.useFakeTimers({
      now: new Date('2026-12-07T10:00:00'),
      toFake: ['Date'],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
  });

  it(`GIVEN today is Monday 2026-12-07, with an event today and one tomorrow
    WHEN the app opens
    THEN it shows today's day view, headed by today's date, with only today's event`, async () => {
    const store = await IndexedDbEventStore.open();
    await store.add({ title: 'Team lunch', date: '2026-12-07' });
    await store.add({ title: 'Gym', date: '2026-12-08' });

    render(<App store={store} />);

    expect(
      screen.getByRole('heading', { name: 'Monday 7 December 2026' }),
    ).toBeDefined();
    expect(
      await screen.findByRole('article', { name: 'Team lunch' }),
    ).toBeDefined();
    expect(screen.queryByRole('article', { name: 'Gym' })).toBeNull();
  });
});
