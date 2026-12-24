# Changelog

Each release's changes, newest first. The pipeline adds a section for each release, built from the commit messages (see README.md, Commit messages).

## web 1.0.52 (2026-12-24)

### Added

- Show an error when the stored events can't be opened

## web 1.0.51 (2026-12-23)

### Added

- Publish a demo on GitHub Pages

## web 1.0.50 (2026-12-22)

### Changed

- Set each script's globals at the top

## web 1.0.49 (2026-12-22)

### Changed

- Trim comments and docs, and name functions for what they do

## web 1.0.48 (2026-12-22)

### Other

- Spell color one way, align docs with the code and set out long lists (docs)

## web 1.0.47 (2026-12-21)

### Other

- Add the MIT license (chore)

## web 1.0.46 (2026-12-21)

### Other

- Fail the pipeline when a commit holds a secret (ci)

## web 1.0.45 (2026-12-21)

### Other

- Link the docs repo by its new name and describe the app as date-only (docs)

## web 1.0.44 (2026-12-21)

### Other

- Lint and format the bash scripts (ci)

## web 1.0.43 (2026-12-21)

### Other

- Remove Xvfb, the X fonts and CUPS from the e2e image (chore)

## web 1.0.42 (2026-12-20)

### Added

- Add a scan review script
- Generate the scan exceptions from one decisions file
- Record each finding's title in the scan review

### Changed

- Leave the image scans to calendar-notes-gitops (pipeline)

### Other

- Review the scan exceptions (chore)

## web 1.0.41 (2026-12-17)

### Other

- Finish the reason comments (docs)

## web 1.0.40 (2026-12-17)

### Other

- Add the project story to the README (docs)

## web 1.0.39 (2026-12-16)

### Other

- Start reason comments with "Reason: " (docs)

## web 1.0.38 (2026-12-16)

### Other

- Generate the code reference with TypeDoc (docs)

## web 1.0.37 (2026-12-15)

### Other

- Say what developing and releasing need (docs)

## web 1.0.36 (2026-12-14)

### Added

- Open the app when the web server is off

## web 1.0.35 (2026-12-14)

### Changed

- Send brotli-compressed files, with gzip as fallback

## web 1.0.34 (2026-12-14)

### Other

- Use the browser's own event ids in end-to-end tests (test)

## web 1.0.33 (2026-12-12)

### Other

- Check each screen for accessibility problems (test)

## web 1.0.32 (2026-12-12)

### Added

- Show a crash screen instead of a blank page

## web 1.0.31 (2026-12-11)

### Other

- Time importing a big export file, and keep the view timing working at weekends (test)

## web 1.0.30 (2026-12-11)

### Added

- Move an event to another date from the edit pop-up

## web 1.0.29 (2026-12-11)

### Other

- Add the test stack run to the view timing section (docs)

## web 1.0.28 (2026-12-11)

### Other

- Add a by-hand timing of the views with many events (test)

## web 1.0.27 (2026-12-11)

### Other

- Add a load test for the web server (test)

## web 1.0.26 (2026-12-11)

### Added

- Send security headers from the web server

## web 1.0.25 (2026-12-11)

### Changed

- Compress text files in nginx

## web 1.0.24 (2026-12-11)

### Other

- Add end-to-end tests for export and import (test)

## web 1.0.23 (2026-12-11)

### Added

- Add notice banner

## web 1.0.22 (2026-12-11)

### Added

- Add import

## web 1.0.21 (2026-12-10)

### Other

- Check arrange, act, assert comments (test)

## web 1.0.20 (2026-12-10)

### Added

- Add export

## web 1.0.19 (2026-12-10)

### Other

- Add end-to-end tests for navigation and cross-view event flows (test)

## web 1.0.18 (2026-12-10)

### Added

- Link the month view to the day view

## web 1.0.17 (2026-12-10)

### Added

- Show holidays first in the day and week views

## web 1.0.16 (2026-12-10)

### Other

- Check the pipeline's failure path (test)

## web 1.0.15 (2026-12-10)

### Added

- Move main only when the gitops run passes, and check gitops before building

## web 1.0.14 (2026-12-10)

### Added

- Add the month view

## web 1.0.13 (2026-12-09)

### Added

- Free the version tag when a run fails before main moves

## web 1.0.12 (2026-12-09)

### Changed

- Make event ids with crypto.randomUUID, stubbed with running numbers in end-to-end tests

## web 1.0.11 (2026-12-09)

### Fixed

- Create event ids on any address and add end-to-end tests for add, edit and delete

## web 1.0.10 (2026-12-09)

### Added

- Add delete to the event form

## web 1.0.9 (2026-12-09)

### Added

- Add editing to the event form

## web 1.0.8 (2026-12-09)

### Added

- Add the event form for new events

## web 1.0.7 (2026-12-08)

### Added

- Add the toolbar

## web 1.0.6 (2026-12-08)

### Added

- Add the week view

## web 1.0.5 (2026-12-08)

### Added

- Move main only when the integration tests pass

## web 1.0.4 (2026-12-08)

### Other

- Check the day view in the end-to-end tests (test)

## web 1.0.3 (2026-12-07)

### Added

- Add the day view

## web 1.0.2 (2026-12-06)

### Added

- Check commit messages and keep a changelog
