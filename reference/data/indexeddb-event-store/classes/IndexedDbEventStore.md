[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [data/indexeddb-event-store](../README.md) / IndexedDbEventStore

# Class: IndexedDbEventStore

The event store kept in the browser's IndexedDB, in the `events` store of the `calendar-notes` database.

## Implements

- [`EventStore`](../../event-store/interfaces/EventStore.md)

## Methods

### add()

> **add**(`event`): `Promise`\<[`CalendarEvent`](../../event-store/interfaces/CalendarEvent.md)\>

Stores a new event and returns it with its id and timestamps.

#### Parameters

##### event

[`NewEvent`](../../event-store/type-aliases/NewEvent.md)

#### Returns

`Promise`\<[`CalendarEvent`](../../event-store/interfaces/CalendarEvent.md)\>

#### Implementation of

[`EventStore`](../../event-store/interfaces/EventStore.md).[`add`](../../event-store/interfaces/EventStore.md#add)

***

### clear()

> **clear**(): `Promise`\<`void`\>

Removes every stored event.

#### Returns

`Promise`\<`void`\>

#### Implementation of

[`EventStore`](../../event-store/interfaces/EventStore.md).[`clear`](../../event-store/interfaces/EventStore.md#clear)

***

### delete()

> **delete**(`id`): `Promise`\<`void`\>

Removes the event with this id; does nothing when there is none.

#### Parameters

##### id

`string`

#### Returns

`Promise`\<`void`\>

#### Implementation of

[`EventStore`](../../event-store/interfaces/EventStore.md).[`delete`](../../event-store/interfaces/EventStore.md#delete)

***

### get()

> **get**(`id`): `Promise`\<[`CalendarEvent`](../../event-store/interfaces/CalendarEvent.md) \| `undefined`\>

Returns the event with this id, or `undefined` when there is none.

#### Parameters

##### id

`string`

#### Returns

`Promise`\<[`CalendarEvent`](../../event-store/interfaces/CalendarEvent.md) \| `undefined`\>

#### Implementation of

[`EventStore`](../../event-store/interfaces/EventStore.md).[`get`](../../event-store/interfaces/EventStore.md#get)

***

### list()

> **list**(): `Promise`\<[`CalendarEvent`](../../event-store/interfaces/CalendarEvent.md)[]\>

Returns every stored event, in no set order.

#### Returns

`Promise`\<[`CalendarEvent`](../../event-store/interfaces/CalendarEvent.md)[]\>

#### Implementation of

[`EventStore`](../../event-store/interfaces/EventStore.md).[`list`](../../event-store/interfaces/EventStore.md#list)

***

### replaceAll()

> **replaceAll**(`events`): `Promise`\<`void`\>

Swaps every stored event for these, as they are, in one step, so a failure keeps the old events.

#### Parameters

##### events

[`CalendarEvent`](../../event-store/interfaces/CalendarEvent.md)[]

#### Returns

`Promise`\<`void`\>

#### Example

```ts
await store.replaceAll(readImport(await file.text()))
```

#### Implementation of

[`EventStore`](../../event-store/interfaces/EventStore.md).[`replaceAll`](../../event-store/interfaces/EventStore.md#replaceall)

***

### update()

> **update**(`id`, `changes`): `Promise`\<[`CalendarEvent`](../../event-store/interfaces/CalendarEvent.md)\>

Applies the changes to the event with this id, sets its `updatedAt`, and returns it; rejects when there is no such event.

#### Parameters

##### id

`string`

##### changes

`Partial`\<[`NewEvent`](../../event-store/type-aliases/NewEvent.md)\>

#### Returns

`Promise`\<[`CalendarEvent`](../../event-store/interfaces/CalendarEvent.md)\>

#### Implementation of

[`EventStore`](../../event-store/interfaces/EventStore.md).[`update`](../../event-store/interfaces/EventStore.md#update)

***

### open()

> `static` **open**(`options?`): `Promise`\<`IndexedDbEventStore`\>

Opens the database, creating it or upgrading its events to the schema's major version first; rejects, keeping the old data, when an upgrade step fails.

#### Parameters

##### options?

The schema version and upgrade steps to use; tests give their own.

###### schemaVersion?

`string` = `SCHEMA_VERSION`

###### steps?

`Map`\<`number`, [`SchemaStep`](../../schema-upgrades/type-aliases/SchemaStep.md)\> = `SCHEMA_STEPS`

#### Returns

`Promise`\<`IndexedDbEventStore`\>

#### Example

```ts
const store = await IndexedDbEventStore.open()
```
