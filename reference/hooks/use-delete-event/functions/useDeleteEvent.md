[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [hooks/use-delete-event](../README.md) / useDeleteEvent

# Function: useDeleteEvent()

> **useDeleteEvent**(): `UseMutationResult`\<`void`, `Error`, `string`, `unknown`\>

Returns a mutation that deletes an event by its id and reloads every view's events.

## Returns

`UseMutationResult`\<`void`, `Error`, `string`, `unknown`\>

## Example

```ts
const deleteEvent = useDeleteEvent(); deleteEvent.mutate(event.id);
```
