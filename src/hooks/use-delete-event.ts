import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEventStore } from './event-store-context';

export const useDeleteEvent = () => {
  const store = useEventStore();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => store.delete(id),
    // Every view's events share the 'events' key, so each one reloads and drops the deleted event.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['events'] }),
  });
};
