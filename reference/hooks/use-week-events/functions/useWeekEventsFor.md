[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [hooks/use-week-events](../README.md) / useWeekEventsFor

# Function: useWeekEventsFor()

> **useWeekEventsFor**(`date`): `UseQueryResult`\<\{\[`k`: `string`\]: [`CalendarEvent`](../../../data/event-store/interfaces/CalendarEvent.md)[]; \}, `Error`\>

Loads the events of the Monday-to-Sunday week holding the date in one read, keyed by each of its 7 days, holidays first.

## Parameters

### date

`string`

## Returns

`UseQueryResult`\<\{\[`k`: `string`\]: [`CalendarEvent`](../../../data/event-store/interfaces/CalendarEvent.md)[]; \}, `Error`\>

## Example

```ts
const { data: weekEvents = {} } = useWeekEventsFor('2026-12-09');
```
