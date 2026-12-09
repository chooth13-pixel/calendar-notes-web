import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { NewEvent } from '../data/event-store';
import { useEventStore } from './event-store-context';

export const useAddEvent = () => {
  const store = useEventStore();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (event: NewEvent) => store.add(event),
    // Every view's events share the 'events' key, so each one reloads and shows the new event.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['events'] }),
  });
};
