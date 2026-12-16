[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [data/schema-upgrades](../README.md) / upgradeEvent

# Function: upgradeEvent()

> **upgradeEvent**(`event`, `fromMajorVersion`, `toMajorVersion`, `steps?`): [`CalendarEvent`](../../event-store/interfaces/CalendarEvent.md)

Upgrades one event from a schema major version to a newer one, running each step in between in order; a missing step leaves the event as it is.

## Parameters

### event

`object`

### fromMajorVersion

`number`

### toMajorVersion

`number`

### steps?

`Map`\<`number`, [`SchemaStep`](../type-aliases/SchemaStep.md)\> = `SCHEMA_STEPS`

## Returns

[`CalendarEvent`](../../event-store/interfaces/CalendarEvent.md)

## Example

```ts
upgradeEvent(storedEvent, 1, 2)
```
