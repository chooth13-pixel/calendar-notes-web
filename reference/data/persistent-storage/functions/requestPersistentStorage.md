[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [data/persistent-storage](../README.md) / requestPersistentStorage

# Function: requestPersistentStorage()

> **requestPersistentStorage**(): `Promise`\<[`Answer`](../type-aliases/Answer.md)\>

Asks the browser to keep the app's data even when space runs low, and returns its answer; never rejects.

## Returns

`Promise`\<[`Answer`](../type-aliases/Answer.md)\>

## Example

```ts
const answer = await requestPersistentStorage()
```
