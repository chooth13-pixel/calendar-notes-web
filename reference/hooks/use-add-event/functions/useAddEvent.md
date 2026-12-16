[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [hooks/use-add-event](../README.md) / useAddEvent

# Function: useAddEvent()

> **useAddEvent**(): `UseMutationResult`\<[`CalendarEvent`](../../../data/event-store/interfaces/CalendarEvent.md), `Error`, [`NewEvent`](../../../data/event-store/type-aliases/NewEvent.md), `unknown`\>

Returns a mutation that stores a new event and reloads every view's events.

## Returns

`UseMutationResult`\<[`CalendarEvent`](../../../data/event-store/interfaces/CalendarEvent.md), `Error`, [`NewEvent`](../../../data/event-store/type-aliases/NewEvent.md), `unknown`\>

## Example

```ts
const addEvent = useAddEvent(); addEvent.mutate({ title: 'Lunch', date: '2026-12-09' });
```
