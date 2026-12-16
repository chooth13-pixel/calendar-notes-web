[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [data/export-file](../README.md) / exportFileName

# Function: exportFileName()

> **exportFileName**(`date`): `string`

Returns the export file's name for a calendar day, so each day's backup keeps its own file.

## Parameters

### date

`string`

## Returns

`string`

## Example

```ts
exportFileName(today()) // 'calendar-notes-2027-01-31.json'
```
