import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEventStore } from './event-store-context';
import { type CalendarEvent } from '../data/event-store';

/**
 * Returns a mutation that swaps every stored event for the given ones, such as an import, and reloads every view's events.
 * @example const replaceEvents = useReplaceEvent(); replaceEvents.mutate(readImport(await file.text()));
 */
export const useReplaceEvent = () => {
  const store = useEventStore();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (events: CalendarEvent[]) => store.replaceAll(events),
    // Reason: every view's events share the 'events' key, so each one reloads and shows the new events.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['events'] }),
  });
};
