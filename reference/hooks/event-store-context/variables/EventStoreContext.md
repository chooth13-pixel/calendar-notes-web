[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [hooks/event-store-context](../README.md) / EventStoreContext

# Variable: EventStoreContext

> `const` **EventStoreContext**: `Context`\<[`EventStore`](../../../data/event-store/interfaces/EventStore.md) \| `null`\>

Hands the app's event store to the components below its provider.

## Example

```ts
<EventStoreContext.Provider value={store}>...</EventStoreContext.Provider>
```
