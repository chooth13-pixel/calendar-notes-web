[**calendar-notes-web code reference**](../../../README.md)

***

[calendar-notes-web code reference](../../../README.md) / [views/EventCard](../README.md) / EventCard

# Function: EventCard()

> **EventCard**(`__namedParameters`): `Element`

Shows an event as a card with its colour strip; mini is the one-line version for a month cell, with a long title cut short. Clicking anywhere on the card calls `onEdit`.

## Parameters

### \_\_namedParameters

#### event

[`CalendarEvent`](../../../data/event-store/interfaces/CalendarEvent.md)

#### mini?

`boolean` = `false`

#### onEdit

() => `void`

## Returns

`Element`

## Example

```ts
<EventCard event={event} onEdit={() => edit(event)} mini />
```
