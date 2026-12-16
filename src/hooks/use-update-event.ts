import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { NewEvent } from '../data/event-store';
import { useEventStore } from './event-store-context';

/**
 * Returns a mutation that changes an event by its id and reloads every view's events.
 * @example const updateEvent = useUpdateEvent(); updateEvent.mutate({ id: event.id, changes: { title: 'Dinner' } });
 */
export const useUpdateEvent = () => {
  const store = useEventStore();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, changes }: { id: string; changes: Partial<NewEvent> }) =>
      store.update(id, changes),
    // Reason: every view's events share the 'events' key, so each one reloads and shows the change.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['events'] }),
  });
};
