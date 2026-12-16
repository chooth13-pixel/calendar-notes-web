[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [data/import-file](../README.md) / readImport

# Function: readImport()

> **readImport**(`text`, `appSchemaVersion?`, `steps?`): [`CalendarEvent`](../../event-store/interfaces/CalendarEvent.md)[]

Reads an export file's text and returns its events, checked and cleaned to the app's rules and upgraded to the app's schema; throws ImportError, changing nothing, when the file or any of its events is wrong.

## Parameters

### text

`string`

### appSchemaVersion?

`string` = `SCHEMA_VERSION`

The schema version to upgrade to; tests give their own.

### steps?

`Map`\<`number`, [`SchemaStep`](../../schema-upgrades/type-aliases/SchemaStep.md)\> = `SCHEMA_STEPS`

The upgrade steps to run; tests give their own.

## Returns

[`CalendarEvent`](../../event-store/interfaces/CalendarEvent.md)[]

## Example

```ts
readImport(await file.text())
```
