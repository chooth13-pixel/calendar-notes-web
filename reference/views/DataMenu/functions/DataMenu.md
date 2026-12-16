[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [views/DataMenu](../README.md) / DataMenu

# Function: DataMenu()

> **DataMenu**(`props`): `Element`

The toolbar's Data menu: Export saves every stored event to a file, and Import replaces them with a file's events once the user confirms.

## Parameters

### props

The menu's options.

#### download?

(`name`, `text`) => `void` = `downloadFile`

Saves the export file; tests give their own.

## Returns

`Element`

## Example

```ts
<DataMenu />
```
