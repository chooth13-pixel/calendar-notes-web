[**calendar-notes-web code reference**](../../README.md)

***

[calendar-notes-web code reference](../../README.md) / [App](../README.md) / default

# Function: default()

> **default**(`__namedParameters`): `Element`

The whole app: the day, week and month pages inside the shared frame, with the event store, data loading, notices and crash screen around them. A bare `/`, `/week` or `/month` goes to today.

## Parameters

### \_\_namedParameters

#### store

[`EventStore`](../../data/event-store/interfaces/EventStore.md)

## Returns

`Element`

## Example

```ts
<BrowserRouter><App store={await openEventStore()} /></BrowserRouter>
```
