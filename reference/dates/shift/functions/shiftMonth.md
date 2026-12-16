[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [dates/shift](../README.md) / shiftMonth

# Function: shiftMonth()

> **shiftMonth**(`date`, `months`): `string`

Moves a date by whole months, landing on the month's last day when it is shorter.

## Parameters

### date

`string`

### months

`number`

## Returns

`string`

## Example

```ts
shiftMonth('2027-01-31', 1) // '2027-02-28'
```
