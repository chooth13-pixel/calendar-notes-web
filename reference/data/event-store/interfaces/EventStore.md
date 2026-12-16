[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [data/event-store](../README.md) / EventStore

# Interface: EventStore

Reads and writes events.

Reason: the app picks one store, so an online version can replace the browser one later.

## Methods

### add()

> **add**(`event`): `Promise`\<[`CalendarEvent`](CalendarEvent.md)\>

Stores a new event and returns it with its id and timestamps.

#### Parameters

##### event

[`NewEvent`](../type-aliases/NewEvent.md)

#### Returns

`Promise`\<[`CalendarEvent`](CalendarEvent.md)\>

***

### clear()

> **clear**(): `Promise`\<`void`\>

Removes every stored event.

#### Returns

`Promise`\<`void`\>

***

### delete()

> **delete**(`id`): `Promise`\<`void`\>

Removes the event with this id; does nothing when there is none.

#### Parameters

##### id

`string`

#### Returns

`Promise`\<`void`\>

***

### get()

> **get**(`id`): `Promise`\<[`CalendarEvent`](CalendarEvent.md) \| `undefined`\>

Returns the event with this id, or `undefined` when there is none.

#### Parameters

##### id

`string`

#### Returns

`Promise`\<[`CalendarEvent`](CalendarEvent.md) \| `undefined`\>

***

### list()

> **list**(): `Promise`\<[`CalendarEvent`](CalendarEvent.md)[]\>

Returns every stored event, in no set order.

#### Returns

`Promise`\<[`CalendarEvent`](CalendarEvent.md)[]\>

***

### replaceAll()

> **replaceAll**(`events`): `Promise`\<`void`\>

Swaps every stored event for these, as they are, in one step, so a failure keeps the old events.

#### Parameters

##### events

[`CalendarEvent`](CalendarEvent.md)[]

#### Returns

`Promise`\<`void`\>

#### Example

```ts
await store.replaceAll(readImport(await file.text()))
```

***

### update()

> **update**(`id`, `changes`): `Promise`\<[`CalendarEvent`](CalendarEvent.md)\>

Applies the changes to the event with this id, sets its `updatedAt`, and returns it; rejects when there is no such event.

#### Parameters

##### id

`string`

##### changes

`Partial`\<[`NewEvent`](../type-aliases/NewEvent.md)\>

#### Returns

`Promise`\<[`CalendarEvent`](CalendarEvent.md)\>
