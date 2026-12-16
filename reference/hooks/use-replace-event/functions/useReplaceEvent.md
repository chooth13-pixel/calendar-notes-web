[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [hooks/use-replace-event](../README.md) / useReplaceEvent

# Function: useReplaceEvent()

> **useReplaceEvent**(): `UseMutationResult`\<`void`, `Error`, [`CalendarEvent`](../../../data/event-store/interfaces/CalendarEvent.md)[], `unknown`\>

Returns a mutation that swaps every stored event for the given ones, such as an import, and reloads every view's events.

## Returns

`UseMutationResult`\<`void`, `Error`, [`CalendarEvent`](../../../data/event-store/interfaces/CalendarEvent.md)[], `unknown`\>

## Example

```ts
const replaceEvents = useReplaceEvent(); replaceEvents.mutate(readImport(await file.text()));
```
