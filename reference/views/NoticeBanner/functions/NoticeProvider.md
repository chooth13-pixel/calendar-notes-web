[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [views/NoticeBanner](../README.md) / NoticeProvider

# Function: NoticeProvider()

> **NoticeProvider**(`__namedParameters`): `Element`

Holds the notices, so any component below it can raise or clear one with `useNotice()`.

An error covers an update notice, which shows again once the error closes, so a waiting new version is never lost; a new error replaces an older one, and a new update notice replaces whatever shows.

## Parameters

### \_\_namedParameters

#### children

`ReactNode`

## Returns

`Element`

## Example

```ts
<NoticeProvider><App /></NoticeProvider>
```
