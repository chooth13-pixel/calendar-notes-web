[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [views/CrashScreen](../README.md) / CrashBoundary

# Function: CrashBoundary()

> **CrashBoundary**(`__namedParameters`): `Element`

Shows `CrashScreen` in place of its children when they throw while drawing, and tries them again when `resetKey` changes, such as on a new address.

## Parameters

### \_\_namedParameters

#### children

`ReactNode`

#### resetKey?

`string`

## Returns

`Element`

## Example

```ts
<CrashBoundary resetKey={pathname}><Outlet /></CrashBoundary>
```
