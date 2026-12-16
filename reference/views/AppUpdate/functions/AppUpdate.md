[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [views/AppUpdate](../README.md) / AppUpdate

# Function: AppUpdate()

> **AppUpdate**(): `null`

Registers the service worker that keeps the app's files for offline use, and raises an update notice with Reload once a new version is waiting. Nothing changes until Reload is tapped, so an edit in progress is never lost.

## Returns

`null`

## Example

```ts
<AppUpdate /> // once, below the NoticeProvider
```
