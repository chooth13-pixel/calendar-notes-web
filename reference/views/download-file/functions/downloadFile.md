[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [views/download-file](../README.md) / downloadFile

# Function: downloadFile()

> **downloadFile**(`name`, `text`): `void`

Saves text as a JSON file through the browser's usual download.

Reason: a link download works in every browser, unlike the newer file-saving dialog.

## Parameters

### name

`string`

### text

`string`

## Returns

`void`

## Example

```ts
downloadFile('calendar-notes-2026-12-10.json', text)
```
