[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [views/EventForm](../README.md) / EventForm

# Function: EventForm()

> **EventForm**(`__namedParameters`): `Element`

The pop-up for adding an event on `date`, or, given `event`, for editing or deleting that event. It calls `onClose` once it closes, saved or not.

## Parameters

### \_\_namedParameters

#### date

`string`

#### event?

[`CalendarEvent`](../../../data/event-store/interfaces/CalendarEvent.md)

#### onClose

() => `void`

## Returns

`Element`

## Example

```ts
<EventForm date="2026-12-09" onClose={() => setFormData(null)} />
```
