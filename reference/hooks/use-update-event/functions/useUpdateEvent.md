[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [hooks/use-update-event](../README.md) / useUpdateEvent

# Function: useUpdateEvent()

> **useUpdateEvent**(): `UseMutationResult`\<[`CalendarEvent`](../../../data/event-store/interfaces/CalendarEvent.md), `Error`, \{ `changes`: `Partial`\<[`NewEvent`](../../../data/event-store/type-aliases/NewEvent.md)\>; `id`: `string`; \}, `unknown`\>

Returns a mutation that changes an event by its id and reloads every view's events.

## Returns

`UseMutationResult`\<[`CalendarEvent`](../../../data/event-store/interfaces/CalendarEvent.md), `Error`, \{ `changes`: `Partial`\<[`NewEvent`](../../../data/event-store/type-aliases/NewEvent.md)\>; `id`: `string`; \}, `unknown`\>

## Example

```ts
const updateEvent = useUpdateEvent(); updateEvent.mutate({ id: event.id, changes: { title: 'Dinner' } });
```
