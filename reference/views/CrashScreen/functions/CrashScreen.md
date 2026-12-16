[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [views/CrashScreen](../README.md) / CrashScreen

# Function: CrashScreen()

> **CrashScreen**(`props`): `Element`

The message shown in place of a screen that broke while drawing, with a way to try again and a way to today. React logs the error to the console.

## Parameters

### props

The screen's options.

#### reload?

() => `void` = `...`

Reloads the page; tests give their own.

## Returns

`Element`

## Example

```ts
<ErrorBoundary fallbackRender={() => <CrashScreen />}>...</ErrorBoundary> // or through CrashBoundary
```
