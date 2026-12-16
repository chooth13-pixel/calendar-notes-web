[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [data/open-event-store](../README.md) / openEventStore

# Function: openEventStore()

> **openEventStore**(): `Promise`\<[`EventStore`](../../event-store/interfaces/EventStore.md)\>

Opens the app's event store, upgrading stored events to the current schema first when needed.

## Returns

`Promise`\<[`EventStore`](../../event-store/interfaces/EventStore.md)\>

## Example

```ts
const store = await openEventStore()
```
