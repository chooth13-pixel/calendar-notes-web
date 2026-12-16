[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [data/export-file](../README.md) / buildExport

# Function: buildExport()

> **buildExport**(`events`, `now`): [`ExportFile`](../interfaces/ExportFile.md)

Returns the export file's content for these events, stamped with the current schema version and the given time.

## Parameters

### events

[`CalendarEvent`](../../event-store/interfaces/CalendarEvent.md)[]

### now

`Date`

## Returns

[`ExportFile`](../interfaces/ExportFile.md)

## Example

```ts
buildExport(await store.list(), new Date())
```
