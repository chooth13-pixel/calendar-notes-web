import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { NewEvent } from '../data/event-store';
import { useEventStore } from './event-store-context';

export const useUpdateEvent = () => {
  const store = useEventStore();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, changes }: { id: string; changes: Partial<NewEvent> }) =>
      store.update(id, changes),
    // Every view's events share the 'events' key, so each one reloads and shows the change.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['events'] }),
  });
};
