[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [views/NoticeBanner](../README.md) / Notices

# Type Alias: Notices

> **Notices** = `object`

What [useNotice](../functions/useNotice.md) returns.

## Properties

### clear

> **clear**: () => `void`

Drops the error notice, keeping any update notice.

#### Returns

`void`

***

### close

> **close**: () => `void`

Drops the notice on show.

#### Returns

`void`

***

### notice

> **notice**: [`Notice`](Notice.md) \| `null`

The notice on show: the error if there is one, otherwise the update notice.

***

### show

> **show**: (`message`, `options?`) => `void`

Raises a notice, an error unless `kind` says otherwise.

#### Parameters

##### message

`string`

##### options?

###### action?

[`NoticeAction`](NoticeAction.md)

###### kind?

[`NoticeKind`](NoticeKind.md)

#### Returns

`void`
