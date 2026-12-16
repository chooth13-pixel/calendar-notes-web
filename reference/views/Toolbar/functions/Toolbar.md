[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [views/Toolbar](../README.md) / Toolbar

# Function: Toolbar()

> **Toolbar**(`__namedParameters`): `Element`

The page's header: Today, previous and next buttons, the heading for the view's date, the view tabs, and `menu` at its right end.

## Parameters

### \_\_namedParameters

#### date

`string`

#### menu?

`ReactNode`

#### view

[`View`](../type-aliases/View.md)

## Returns

`Element`

## Example

```ts
<Toolbar view="week" date="2026-12-09" menu={<DataMenu />} />
```
