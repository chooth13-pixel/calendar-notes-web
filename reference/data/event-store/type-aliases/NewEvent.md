[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [data/event-store](../README.md) / NewEvent

# Type Alias: NewEvent

> **NewEvent** = `Omit`\<[`CalendarEvent`](../interfaces/CalendarEvent.md), `"id"` \| `"createdAt"` \| `"updatedAt"` \| `"isHoliday"`\> & `object`

An event before it is stored: the store adds its id and timestamps, and `isHoliday` defaults to `false`.

## Type Declaration

### isHoliday?

> `optional` **isHoliday?**: `boolean`
