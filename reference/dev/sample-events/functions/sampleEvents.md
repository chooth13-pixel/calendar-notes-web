[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [dev/sample-events](../README.md) / sampleEvents

# Function: sampleEvents()

> **sampleEvents**(`today`): [`NewEvent`](../../../data/event-store/type-aliases/NewEvent.md)[]

Returns sample events for trying out the views: a busy week holding the given day, with a long title and two holidays, and two or three events in each other week of its month grid.

## Parameters

### today

`Date`

## Returns

[`NewEvent`](../../../data/event-store/type-aliases/NewEvent.md)[]

## Example

```ts
sampleEvents(new Date())
```
