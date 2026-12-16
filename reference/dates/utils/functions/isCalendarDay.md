[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [dates/utils](../README.md) / isCalendarDay

# Function: isCalendarDay()

> **isCalendarDay**(`value`): `value is string`

Tells whether a value is a date as `YYYY-MM-DD` that is a real day, so 2026-11-31 is refused, as November has 30 days.

## Parameters

### value

`unknown`

## Returns

`value is string`

## Example

```ts
isCalendarDay(params.date)
```
