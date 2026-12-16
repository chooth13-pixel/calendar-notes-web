[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [data/event-store](../README.md) / CalendarEvent

# Interface: CalendarEvent

An event as it is stored: a title on a calendar day, with optional notes and color, and when it was made and last changed.

## Properties

### color?

> `optional` **color?**: `string`

A color value from [views/EventForm!EVENT\_COLORS](../../../views/EventForm/variables/EVENT_COLORS.md).

***

### createdAt

> **createdAt**: `string`

An ISO 8601 timestamp in UTC.

***

### date

> **date**: `string`

The calendar day, as `YYYY-MM-DD`.

***

### id

> **id**: `string`

***

### isHoliday

> **isHoliday**: `boolean`

***

### notes?

> `optional` **notes?**: `string`

***

### title

> **title**: `string`

***

### updatedAt

> **updatedAt**: `string`

An ISO 8601 timestamp in UTC.
