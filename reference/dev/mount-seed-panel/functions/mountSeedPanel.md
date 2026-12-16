[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [dev/mount-seed-panel](../README.md) / mountSeedPanel

# Function: mountSeedPanel()

> **mountSeedPanel**(): `Promise`\<`void`\>

Opens the event store and shows the [dev/SeedPanel!SeedPanel](../../SeedPanel/functions/SeedPanel.md) at the foot of the page, outside the app.

## Returns

`Promise`\<`void`\>

## Example

```ts
if (import.meta.env.DEV) await mountSeedPanel();
```
