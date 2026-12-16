import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { NewEvent } from '../data/event-store';
import { useEventStore } from './event-store-context';

/**
 * Returns a mutation that stores a new event and reloads every view's events.
 * @example const addEvent = useAddEvent(); addEvent.mutate({ title: 'Lunch', date: '2026-12-09' });
 */
export const useAddEvent = () => {
  const store = useEventStore();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (event: NewEvent) => store.add(event),
    // Reason: every view's events share the 'events' key, so each one reloads and shows the new event.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['events'] }),
  });
};
