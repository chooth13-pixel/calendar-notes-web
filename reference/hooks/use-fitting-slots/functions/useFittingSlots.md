[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [hooks/use-fitting-slots](../README.md) / useFittingSlots

# Function: useFittingSlots()

> **useFittingSlots**(`grid`, `content`): `number`

Counts how many one-line entries fit in the grid's cell lists, measuring the first list and the first entry, again whenever the grid resizes or its content changes.

Reason: all the month grid's rows share one height, so one list stands for all.

## Parameters

### grid

`RefObject`\<`HTMLElement` \| `null`\>

### content

`unknown`

## Returns

`number`

## Example

```ts
const slots = useFittingSlots(gridRef, monthEvents);
```
