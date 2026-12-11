import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEventStore } from './event-store-context';
import { type CalendarEvent } from '../data/event-store';

export const useReplaceEvent = () => {
  const store = useEventStore();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (events: CalendarEvent[]) => store.replaceAll(events),
    // Every view's events share the 'events' key, so each one reloads and drops the deleted event.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['events'] }),
  });
};
