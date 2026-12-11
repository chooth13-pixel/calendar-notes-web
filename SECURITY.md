# Security

How the app keeps user-entered data harmless. Events come from the event form, from an imported file, or from data saved by another version of the app, so every path below treats event fields as untrusted text.

## Contents
- [Text is escaped](#text-is-escaped)
- [No query language](#no-query-language)
- [Colors](#colors)
- [Import checks](#import-checks)

## Text is escaped
Titles, notes and every other field are shown through React, which escapes text before it reaches the page, so HTML or script in a field shows as plain characters and never runs. The app never inserts raw HTML: no `innerHTML` and no `dangerouslySetInnerHTML`. Keep it that way; a feature that needs rich text needs its own sanitizer first.

## No query language
Events are stored as plain objects in the browser's IndexedDB, read and written by id. No query text is built from user input, so there is nothing to inject into.

## Colors
The event form offers only the colors in `EVENT_COLORS` (`src/views/EventForm.tsx`), but stored events and imported files may hold other colors, such as one added by a newer version, and those are kept. A color is applied through a React style object, which sets that one CSS property only, so an unexpected value is ignored by the browser and can't add other styles or run code.

## Import checks
An imported file is checked before anything is stored (`src/data/import-file.ts`): it must be an export file, and each event's fields are checked and cleaned to the app's own rules (text trimmed, a title, a real calendar day, a color given as text, valid timestamps, a true or false holiday mark). Fields the app doesn't know are kept as they are, so newer data survives a rollback. If any event fails, the whole file is refused and the stored events stay unchanged.
