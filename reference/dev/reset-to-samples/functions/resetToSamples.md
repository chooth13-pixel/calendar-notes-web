[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [dev/reset-to-samples](../README.md) / resetToSamples

# Function: resetToSamples()

> **resetToSamples**(`store`, `today`): `Promise`\<`void`\>

Deletes every stored event and stores the sample events for the given day instead.

## Parameters

### store

[`EventStore`](../../../data/event-store/interfaces/EventStore.md)

### today

`Date`

## Returns

`Promise`\<`void`\>

## Example

```ts
await resetToSamples(store, new Date());
```
