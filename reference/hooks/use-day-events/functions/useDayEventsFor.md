[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [hooks/use-day-events](../README.md) / useDayEventsFor

# Function: useDayEventsFor()

> **useDayEventsFor**(`date`): `UseQueryResult`\<[`CalendarEvent`](../../../data/event-store/interfaces/CalendarEvent.md)[], `Error`\>

Loads the events on a day, holidays first.

## Parameters

### date

`string`

## Returns

`UseQueryResult`\<[`CalendarEvent`](../../../data/event-store/interfaces/CalendarEvent.md)[], `Error`\>

## Example

```ts
const { data: dayEvents = [] } = useDayEventsFor('2026-12-09');
```
