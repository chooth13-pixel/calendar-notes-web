[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [views/fit-entries](../README.md) / fitEntries

# Function: fitEntries()

> **fitEntries**\<`T`\>(`events`, `slots`): `object`

Splits a cell's events into those shown and the count behind "+N more"; the "+N more" line takes a slot of its own.

## Type Parameters

### T

`T`

## Parameters

### events

`T`[]

### slots

`number`

## Returns

`object`

### more

> **more**: `number`

### shown

> **shown**: `T`[]

## Example

```ts
fitEntries(events, 4) // { shown: events.slice(0, 3), more: events.length - 3 }
```
