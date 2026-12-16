import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEventStore } from './event-store-context';

/**
 * Returns a mutation that deletes an event by its id and reloads every view's events.
 * @example const deleteEvent = useDeleteEvent(); deleteEvent.mutate(event.id);
 */
export const useDeleteEvent = () => {
  const store = useEventStore();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => store.delete(id),
    // Reason: every view's events share the 'events' key, so each one reloads and drops the deleted event.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['events'] }),
  });
};
