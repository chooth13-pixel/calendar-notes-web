[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [views/NoticeBanner](../README.md) / useNotice

# Function: useNotice()

> **useNotice**(): [`Notices`](../type-aliases/Notices.md)

Raises a notice, or clears the error notice. A notice is an error unless its kind says otherwise, and may offer one action button.

## Returns

[`Notices`](../type-aliases/Notices.md)

## Examples

```ts
const { show, clear } = useNotice(); show("That file isn't a Calendar Notes export.");
```

```ts
show('A new version is ready.', { kind: 'update', action: { label: 'Reload', run: reload } })
```
