# Security

How the app keeps user-entered data harmless. Events come from the event form, from an imported file, or from data saved by another version of the app, so every path below treats event fields as untrusted text.

## Contents
- [Text is escaped](#text-is-escaped)
- [No query language](#no-query-language)
- [Colors](#colors)
- [Import checks](#import-checks)
- [Security headers](#security-headers)

## Text is escaped
Titles, notes and every other field are shown through React, which escapes text before it reaches the page, so HTML or script in a field shows as plain characters and never runs. The app never inserts raw HTML: no `innerHTML` and no `dangerouslySetInnerHTML`. Keep it that way; a feature that needs rich text needs its own sanitizer first.

## No query language
Events are stored as plain objects in the browser's IndexedDB, read and written by id. No query text is built from user input, so there is nothing to inject into.

## Colors
The event form offers only the colors in `EVENT_COLORS` (`src/views/EventForm.tsx`), but stored events and imported files may hold other colors, such as one added by a newer version, and those are kept. A color is applied through a React style object, which sets that one CSS property only, so an unexpected value is ignored by the browser and can't add other styles or run code.

## Import checks
An imported file is checked before anything is stored (`src/data/import-file.ts`): it must be an export file, and each event's fields are checked and cleaned to the app's own rules:

- text trimmed
- a title
- a real calendar day
- a color given as text
- valid timestamps
- a true or false holiday mark

Fields the app doesn't know are kept as they are, so newer data survives a rollback. If any event fails, the whole file is refused and the stored events stay unchanged.

## Security headers
nginx sends three security headers with every response, set once in `nginx.conf`:
- `Content-Security-Policy`: the page may load scripts, styles and other files only from its own address, plugins are off, and no other site may show the app in a frame. If a field's text ever did reach the page as HTML, a script in it still could not run or load from elsewhere.
- `X-Content-Type-Options: nosniff`: browsers use the file type nginx sends and never guess another, so a file can't be run as a script by mistake.
- `Referrer-Policy: no-referrer`: no address is passed on when a link is followed, as the app links nowhere outside.

A section of `nginx.conf` that sets its own header, such as the cache headers, keeps these too, through `add_header_inherit merge`. The `security-headers` end-to-end test checks the headers on the page, the script and the service worker file, and that the browser blocks nothing while an event is added and the service worker starts.
