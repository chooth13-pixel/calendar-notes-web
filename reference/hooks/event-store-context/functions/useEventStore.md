[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [hooks/event-store-context](../README.md) / useEventStore

# Function: useEventStore()

> **useEventStore**(): [`EventStore`](../../../data/event-store/interfaces/EventStore.md)

Returns the event store from the nearest [EventStoreContext](../variables/EventStoreContext.md) provider; throws when there is none.

## Returns

[`EventStore`](../../../data/event-store/interfaces/EventStore.md)

## Example

```ts
const store = useEventStore();
```
