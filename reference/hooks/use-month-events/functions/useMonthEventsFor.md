[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [hooks/use-month-events](../README.md) / useMonthEventsFor

# Function: useMonthEventsFor()

> **useMonthEventsFor**(`date`): `UseQueryResult`\<`Record`\<`string`, [`CalendarEvent`](../../../data/event-store/interfaces/CalendarEvent.md)[]\>\>

Loads the events of the month grid holding the date in one read, keyed by each of its 42 days, holidays first.

## Parameters

### date

`string`

## Returns

`UseQueryResult`\<`Record`\<`string`, [`CalendarEvent`](../../../data/event-store/interfaces/CalendarEvent.md)[]\>\>

## Example

```ts
const { data: monthEvents = {} } = useMonthEventsFor('2026-12-09');
```
