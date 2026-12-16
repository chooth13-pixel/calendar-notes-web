[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [views/Frame](../README.md) / Frame

# Function: Frame()

> **Frame**(): `Element`

The layout around every calendar page: update and error notices, the toolbar with its New event and Data buttons, and the page itself, which shows the crash screen if it breaks. An address with no valid date goes to today's page of the same view.

## Returns

`Element`

## Example

```ts
<Route element={<Frame />}>...</Route>
```
