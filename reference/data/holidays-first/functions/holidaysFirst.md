[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [data/holidays-first](../README.md) / holidaysFirst

# Function: holidaysFirst()

> **holidaysFirst**(`events`): [`CalendarEvent`](../../event-store/interfaces/CalendarEvent.md)[]

Returns a new list with the holidays before the other events, each group keeping its order from the given list.

## Parameters

### events

[`CalendarEvent`](../../event-store/interfaces/CalendarEvent.md)[]

## Returns

[`CalendarEvent`](../../event-store/interfaces/CalendarEvent.md)[]

## Example

```ts
holidaysFirst(dayEvents)
```
