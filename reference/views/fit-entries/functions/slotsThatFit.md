[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [views/fit-entries](../README.md) / slotsThatFit

# Function: slotsThatFit()

> **slotsThatFit**(`available`, `entryHeight`, `gap`): `number`

Counts how many one-line entries fit in a list of the given height, with the given gap between entries. It is at least 1, or [FALLBACK\_SLOTS](../variables/FALLBACK_SLOTS.md) when the entry has no height.

## Parameters

### available

`number`

### entryHeight

`number`

### gap

`number`

## Returns

`number`

## Example

```ts
slotsThatFit(100, 22, 4) // 4
```
