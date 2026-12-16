# calendar-notes-web

The React app, served by nginx. It owns the seed data.

## Contents
- [Getting started](#getting-started)
- [npm scripts](#npm-scripts)
  - [Allow list](#allow-list)
- [Data layer](#data-layer)
  - [Schema version](#schema-version)
  - [Persistent storage](#persistent-storage)
  - [Export](#export)
  - [Seed data](#seed-data)
- [Screens](#screens)
- [Offline opening](#offline-opening)
- [Code reference](#code-reference)
- [Pipeline](#pipeline)
  - [Script tests](#script-tests)
  - [Starting on a test branch](#starting-on-a-test-branch)
  - [Test version](#test-version)
- [Commit messages](#commit-messages)
  - [Changelog](#changelog)
- [Image](#image)
  - [Base image](#base-image)
  - [Versions](#versions)
- [Load test](#load-test)
- [View timing](#view-timing)

## Getting started
Needs Node 24 or later.

```
npm install
npm run dev
```

The script tests use bats, kept as git submodules in `scripts/tests/`. Clone with `git clone --recurse-submodules <url>`, or fetch them in an existing copy with `git submodule update --init`.

Developing needs only this repo: the dev server, `npm run check` and `npm run test:scripts` run with Node alone. Releasing a version needs the rest of the setup: the pipeline hands each version to `calendar-notes-gitops`, which tests it in a throwaway test stack in the cluster that `calendar-notes-infra` builds, behind the https proxy that `calendar-notes-platform` installs, with Docker, the local image registry and the certificate in place (see Pipeline).

## npm scripts
| Command | What it does |
|---|---|
| `npm run check` | Runs the checks of pipeline stages 0 to 2 by hand, in the same order, on any branch, and stops at the first failure: `format:check:pipeline`, `format:check`, `typecheck`, `lint`, `docs:check`, `audit`, `test:scripts` and `test`. It builds nothing and moves nothing, so it suits work on `dev`. Keep it in step with the pipeline's stages 0 to 2 when either changes |
| `npm run format:check` | Checks the code layout with Prettier and changes nothing. Markdown is left out |
| `npm run format` | Fixes the code layout in place |
| `npm run typecheck` | Type check with TypeScript |
| `npm run lint` | Lint, plus code analysis (sonarjs) and risky-code checks (security) |
| `npm run docs` | Rebuilds the code reference in `reference/` from the doc comments (see Code reference) |
| `npm run docs:check` | Fails when an export has no doc comment, when TypeDoc warns, or when the committed `reference/` differs from a fresh build, naming each page that differs |
| `npm run audit` | Looks for known problems in the libraries. Fails on high or critical findings, except those on the allow list, and shows the rest |
| `npm test` | Unit tests with Vitest, with a coverage report. It also runs the tests of the scripts in `scripts/` |
| `npm run test:scripts` | Tests of `pipeline.sh` with [bats](https://github.com/bats-core/bats-core) (see Script tests below). Shows each test file's passed and failed counts, followed by only its failed tests, with why they failed, and last the total. `npm run test:scripts -- --formatter tap` lists every test. Without the bats submodules, it skips them with a warning and passes, but in the pipeline it fails |
| `npm run test:e2e` | End-to-end tests with Playwright, in desktop Chromium, against a running web app. Needs `BASE_URL`, such as `BASE_URL=http://localhost:<port> npm run test:e2e`, and Chromium installed once with `npx playwright install chromium`. It never starts a server. The pipeline also packs these tests into the test image (see Test version) |
| `npm run time:views` | Times how fast each view draws with 5,000 events stored, and how long importing a big export file takes, against a running web app given in `BASE_URL`. Run by hand, never by the pipeline (see View timing) |
| `npm run build` | Builds the web repo into `dist/` |
| `npm run format:check:pipeline` | Checks the layout of `pipeline.sh` with shfmt's rules, run through Prettier by `prettier-plugin-sh`, and changes nothing |
| `npm run format:pipeline` | Fixes the layout of `pipeline.sh` in place |

The app's `format:check` and `format` leave `.sh` files out. Only the two pipeline commands load the shell plugin.

`package.json` has an `overrides` entry that makes every tool use `minimatch` 11, the version with a security fix. `typescript-eslint` and `eslint-plugin-sonarjs` still ask for version 10. The same entry gives `workbox-build` `glob` 15, as its own `glob` 11 needs `minimatch` 10 and finds no files with 11. Remove the entry once both ask for version 11 or later, and check with `npm audit` that it stays clean. TypeDoc gets `minimatch` 10 of its own, as it fails with 11; `npm run audit` shows that copy's two moderate findings, which don't block, as TypeDoc only matches the patterns in `typedoc.json`. Remove that part once TypeDoc works with 11.

### Allow list
`npm run audit` runs `scripts/audit-check.js`, which runs `npm audit` and lists each advisory (vulnerability) once, with its severity and package. A package that is flagged only because it pulls in a flagged package isn't listed again.

Sometimes a high or critical advisory has no fixed version yet. After its risk to this repo has been reviewed, it can go on the allow list, `audit-allow.json`, so it doesn't stop every run. Each entry has:

| Field | What it holds |
|---|---|
| `id` | The advisory ID, such as `GHSA-xxxx-xxxx-xxxx`, from the end of the advisory's link |
| `reason` | Why the risk is accepted for now |
| `until` | The last day the skip counts, as `YYYY-MM-DD`. After it, the advisory stops the run again until it is reviewed |

Every other high or critical advisory still stops the run. An entry for an advisory that no longer shows up is ignored, so remove it once the fixed version is in.

## Data layer
The app keeps its events in the browser, in IndexedDB, through the [idb](https://github.com/jakearchibald/idb) library. The code is in `src/data/`:

| File | What it holds |
|---|---|
| `event-store.ts` | The event's type, `CalendarEvent`, its schema version, `SCHEMA_VERSION` (see Schema version below), and `EventStore`, the interface the rest of the app uses: `add`, `get`, `list`, `update` and `delete`. It knows nothing of IndexedDB or React, so another store, such as one that talks to a server, can take its place |
| `open-event-store.ts` | `openEventStore()`, the one place that picks and opens the store. It gives back an `EventStore`, today the IndexedDB one |
| `indexeddb-event-store.ts` | `IndexedDbEventStore`, which keeps events in the database `calendar-notes`, at the schema version's major number, in one object store, `events`, keyed by `id`. `IndexedDbEventStore.open()` is the only way to make one, so every store has an open database |
| `schema-upgrades.ts` | `SCHEMA_STEPS`, the upgrade step for each major version that changes stored events, and `upgradeEvent()`, which brings an event from an older major up to the current one. It knows nothing of IndexedDB, so import can use it on a file's events too (see Schema version below) |
| `persistent-storage.ts` | `requestPersistentStorage()`, which asks the browser to keep the app's storage when disk space runs low (see Persistent storage below) |

An event has these fields:

| Field | What it holds |
|---|---|
| `id` | Made by the store with `crypto.randomUUID()`, which browsers offer only on HTTPS or `localhost` pages |
| `title` | Required |
| `date` | A calendar day as text, such as `2026-11-03`. It is never turned into a moment in time, so it stays the same day in every time zone |
| `notes`, `color` | Optional |
| `isHoliday` | Required, `true` or `false`. `add` saves `false` when it's left out |
| `createdAt`, `updatedAt` | Set by the store, as UTC text, such as `2026-12-03T09:30:00.000Z` |

- `update(id, changes)` merges in only the given fields and moves `updatedAt` on. It reads and writes in one transaction, so another tab can't change or delete the event in between. For an id with no event, it fails with `Event not found`.
- `delete(id)` succeeds even when no event has that id.
- The unit tests run against [fake-indexeddb](https://github.com/dumbmatter/fakeIndexedDB), with a fresh database per test. The time zone tests save in one zone and read in another, by setting `process.env.TZ` during the test, which Node applies at once.

### Schema version
An event's schema is its set of fields. `SCHEMA_VERSION` in `event-store.ts` is the app's major.minor version, such as `1.0`, read from `package.json` at build time. The minor or major number only goes up when the schema changes, so a release without a schema change is a patch and keeps the same schema version.

Two numbers come from it:

| Number | Where it lives | What it does |
|---|---|---|
| Schema version, such as `1.0` | `SCHEMA_VERSION`, and each export file | Says which schema the app or a file uses |
| Storage version, such as `1` | The IndexedDB database's own version, which is the schema version's major number | The browser refuses an app that asks for a lower number, so an app from an older major can't open newer data |

A minor change isn't recorded in storage. It only adds optional fields, so an app from an older minor of the same major opens the data, ignores fields it doesn't know, and keeps them when it saves an edit, because `update` merges into the stored event. That makes a rollback within one major safe.

When the app opens a database that is new or at a lower major, IndexedDB runs the store's upgrade step in `IndexedDbEventStore.open()`:

- A new database gets its `events` store.
- An older one has every stored event passed through `upgradeEvent()`, which runs the step for each major after the stored one, in order. A major with no step leaves events as they are.
- If any step fails, the whole upgrade is cancelled: the database keeps its old version and events, the error is logged, and `open()` fails.

| Schema | Change | Upgrade step |
|---|---|---|
| 1.0 | The first stored schema | None |

A schema change takes these steps:

1. **A compatible change (minor):** add the new field to `CalendarEvent` as optional, where "missing" means what an older app already does, such as no start time meaning an all-day event. Bump the minor number in `package.json`.
2. **A breaking change (major):** a renamed or removed field, a field that changes meaning, a change an older app could get wrong if it edited the data, or a new index. Bump the major number in `package.json`, and add a step to `SCHEMA_STEPS` keyed by the new major, if stored events need changing.
3. Add a row to the table above, and a test that saves events as the version before left them, then opens the store.
4. Update the shared event schema in the plan's `schemas/event.md`.

`open()` also takes a schema version and steps of its own, for tests only, such as a made-up step to check an upgrade to the next major.

Side note for a browser that ran the dev server before 1.0: its `calendar-notes` database is at version 2, which the app refuses. Delete it once, in the browser's developer tools (Application, then IndexedDB) or with `indexedDB.deleteDatabase('calendar-notes')` in the console.

### Persistent storage
By default a browser may clear a site's storage, IndexedDB included, when disk space runs low. At start-up the app asks the browser to make its storage persistent, so only the user can clear it. The page doesn't wait for the answer, because some browsers, such as Firefox, ask the user first.

- If the storage is already persistent, the app doesn't ask again.
- The browser may say no. Chrome and Edge decide on their own, for example from whether the site is bookmarked or installed.
- The answer shows once in the browser console: `Storage: persistent`, `Storage: best-effort` (the browser said no or failed) or `Storage: unsupported` (the browser can't do it). The app works the same in all three cases.

### Export
The toolbar's **Data** menu has **Export**, which saves every stored event to `calendar-notes-<YYYY-MM-DD>.json` through the browser's usual download. The file is one JSON object: `schemaVersion` (the app's `SCHEMA_VERSION`), `exportedAt` (in UTC) and `events`, the stored events as they are. `buildExport()` and `exportFileName()` in `src/data/export-file.ts` build it, `DataMenu` in `src/views/` reads the store and starts the download, and `Frame` gives the menu to `Toolbar`, which shows it at its right end.

### Seed data
The dev server (`npm run dev`) shows a small panel at the bottom of the page, with a count of stored events and a **Reset to samples** button. The button removes every stored event, then saves a sample set spread over the current week, Monday to Sunday: holidays, events with colours, a long title, and 3 or 4 events on each day, so every column of the week view and the day view the app opens on have cards to show, and a month view can show its overflow. Each event's day comes from its place in the list, so the same date always gives the same set. After a reset, reload the page: the panel writes to the store directly, so the screens don't know the events changed. The code is in `src/dev/`:

| File | What it holds |
|---|---|
| `sample-events.ts` | `sampleEvents(today)`, the sample set for the week of `today` |
| `reset-to-samples.ts` | `resetToSamples(store, today)`, which clears the store and saves the samples |
| `SeedPanel.tsx` | The panel, given the store to show and reset |
| `mount-seed-panel.tsx` | Opens the store and shows the panel in its own root, outside the app |

`main.tsx` loads the panel only when `import.meta.env.DEV` is true. A real build (`npm run build`) replaces that with `false` and drops the seed code altogether, so the deployed app has no seed controls; an end-to-end test checks that on every run.

## Screens
The screens are React components, styled with [Tailwind CSS](https://tailwindcss.com) (version 4, through its Vite plugin; `src/index.css` loads it). Each screen has its own address, with the shown date in it, so the back button and bookmarks keep the date:

| Address | Screen |
|---|---|
| `/` | Goes to `/day/<today>` |
| `/day/<date>` | The day view for that date |
| `/week` | Goes to `/week/<today>` |
| `/week/<date>` | The week view for the week that holds that date, Monday to Sunday |

`main.tsx` waits for `openEventStore()`, then hands the store to `App` inside [React Router](https://reactrouter.com)'s `BrowserRouter`. `App` holds the routes: the two dated ones sit under a parent route with no address of its own, whose `Frame` shows the `Toolbar` as the page's `<header>` above the screen in `<main>`. `App` also wraps the screens in two providers: TanStack Query's, which loads events and keeps them in a cache, and `EventStoreContext`, which gives every screen the store. The router sits in `main.tsx`, so a test can open `App` at any address with React Router's `MemoryRouter`. The web server sends every address to the app (`try_files` in `nginx.conf`), so a reload or a bookmark opens the right screen. If the store can't open, start-up stops with the error in the console.

A screen that breaks while drawing doesn't blank the page. An error boundary from [react-error-boundary](https://github.com/bvaughn/react-error-boundary) around the screen in `Frame` shows `CrashScreen` in its place, below a working toolbar: "Something went wrong.", with **Reload** and **Go to today**, a full page load to today's view of the same kind. Changing the address, such as with the toolbar's arrows or tabs, tries the screen again. A second boundary around the whole of `App` catches errors outside the screen, such as in the toolbar, and shows the same message across the page. React logs each caught error to the browser console. A boundary only catches errors while drawing: a failed click or save, and a store that can't open at start-up, are handled elsewhere.

A date in the address that isn't a real day, such as `/day/2026-11-31`, goes to today's view of the same kind, and the notice banner says the address had no valid date. `Frame` checks it with `isCalendarDay()` from `src/dates/utils.ts`, which import uses for event dates too.

The screens are checked for accessibility on every end-to-end run. `e2e/accessibility.spec.ts` scans the day, week and month views, the new and edit event forms while open, and the open Data menu with [axe](https://github.com/dequelabs/axe-core) through `@axe-core/playwright`, against WCAG 2.2 level AA, and any problem fails the run, named by its rule and the elements it found, such as `color-contrast: a[href="/day/2026-11-30"]`. axe finds problems such as missing labels and low contrast, but not keyboard traps, so a keyboard-only test tabs through the toolbar, adds an event with **New event**, tabs on to it, opens it with Enter, closes it with Escape, and checks that focus goes back each time to the control that opened the form. **New event**, after the tabs in the toolbar, opens `EventForm` for the shown date; it's the way to add an event without a mouse, as clicking a day's empty space needs one.

| Folder | What it holds |
|---|---|
| `src/views/` | The screens: `Frame`, the toolbar above the shown screen; `Toolbar`, with Today, the arrows (one day or one week), the label as the page's `h1` ("Wednesday 9 December 2026" or "7 – 13 Dec 2026") and the Day and Week tabs, all links, the tabs being React Router `NavLink`s that mark the current one with `aria-current="page"`, which also gives it its look; `DayView`, one column of event cards for a date, headed like "Wed 9 Dec", where a click on empty space opens `EventForm` for that date; `WeekView`, 7 equal columns, Monday to Sunday, each headed like "Mon 7 Dec", with today's column marked (`aria-current="date"`, which also gives it its background), where a click on empty space in a column opens `EventForm` for that day; `EventCard`, one event with its colour strip and a "Holiday" label on holidays, whose title is a button stretched over the whole card that opens `EventForm` to edit the event; and `EventForm`, the pop-up for a new event, or, given an event, for editing it with its fields filled in, a built-in `<dialog>` with a required title, notes, a colour (none or one of a few set colours, since the browser's colour picker can't be left empty) and a Holiday tick, read once on Save, with Cancel and Escape closing it unsaved. An edit sends empty notes and "No color" as unset, so the store's merge removes the old values, and an event whose colour has no swatch, such as a sample event's, gets a "Current color" choice, so saving keeps it. The week keeps a minimum width, so a narrow screen scrolls sideways |
| `src/hooks/` | `EventStoreContext` with `useEventStore()`, `useDayEventsFor(date)`, which loads a date's events through TanStack Query under the key `['events', date]`, `useWeekEventsFor(date)`, which reads the store once and groups the week's events by day under `['events', 'week', <Monday>]`, `useAddEvent()`, which saves a new event, and `useUpdateEvent()`, which saves changes to one; both then refresh `'events'`. Every key starts with `'events'`, so refreshing that one key reloads every screen, and the week's key never clashes with a day's. They live outside `src/data/`, so the data layer stays free of React |
| `src/dates/` | `today()`, the browser's local date as `YYYY-MM-DD`, and `mondayOf(date)` and `weekDays(monday)`, a date's week from Monday to Sunday, `shiftDate(date, days)`, the arrows' target, and `dayLabel(date)` and `weekLabel(date)`, the toolbar's label, which shows a week's month and year only once when they're shared. They never use UTC, so a date doesn't change early or late in zones away from UTC, and they count whole calendar days, so a clock change never moves one |

Dates are calendar days, held as `YYYY-MM-DD` text. To show one, read it with date-fns `parseISO`, which reads a date-only string as a local date, and format it with date-fns `format`, which gives the same text in every browser. `new Date('YYYY-MM-DD')` reads the string as UTC, and `Intl.DateTimeFormat` output differs between browsers and Node.

An event's colour is set with an inline style, not a class name: Tailwind keeps only the class names it finds written out in full, so a name pieced together at run time gets no style.

## Offline opening
The app opens even when the web server doesn't answer, such as while the cluster is stopped. A service worker, built by [vite-plugin-pwa](https://vite-pwa-org.netlify.app) with Workbox, keeps the page, its script and its styles in the browser on the first visit. After that, the browser opens the app from that copy, and the events come from browser storage as always. Every address opens the page, as on the server, so a bookmarked view works offline too. Nothing is kept while developing (`npm run dev`); only a real build makes the worker.

`AppUpdate` in `src/views/` registers the worker from the app's own script, as the content security policy refuses an inline script, and looks for a new version every hour as well as on each page load. A new version downloads in the background and then waits: the notice banner (`NoticeBanner`) shows "A new version of Calendar Notes is ready." with **Reload**, and nothing changes until Reload is tapped, so an edit in progress is never lost. An error covers the update notice, which shows again once the error is closed. nginx sends the worker file, `sw.js`, with `no-cache`, like the page, so the browser always checks it for a new version.

The `offline` end-to-end test cuts the network after a visit, then checks that the app opens with its events, that a view's address opens, and that adding, editing and deleting still work across offline reloads. Browsers allow a service worker only on https or `localhost`, so the test runs against the test stack's https address.

## Code reference
The code reference in [`reference/`](reference/README.md) lists every export in `src/`, except tests, with what it does and how to call it. [TypeDoc](https://typedoc.org) builds it as Markdown pages, through `typedoc-plugin-markdown`, from the JSDoc comments (`/** ... */`) above each export, so it follows the code. Its settings are in `typedoc.json`.

Each export gets a JSDoc comment for callers: what it does, with `@example` for how to call it, and `@param` or `@returns` only where the names and types don't say enough. A comment that gives a reason the code can't show starts with "Reason: ".

After changing an export or its comment, rebuild the reference with `npm run docs` and commit `reference/` with the change. `npm run docs:check`, part of `npm run check` and the pipeline's quick checks, fails on an export with no doc comment, on any other TypeDoc warning, or when the committed reference is out of date. The reference leaves out source line links, so a change inside a function doesn't make it out of date.

## Pipeline
A plain local script in this repo, `pipeline.sh`. It runs only on a test branch, and the git hooks start it there (see Starting on a test branch). It can also be run by hand from the root of this repo, on a test branch:

```sh
./scripts/pipeline.sh
```

Its script conventions are in [SCRIPTS.md](SCRIPTS.md). Its test conventions are in [TESTS.md](TESTS.md).

```mermaid
flowchart TD
  dev["Work on dev: commits start nothing"] -- "finished work" --> start(["Commit, merge or rebase on a test/* branch"])
  start --> check{"Branch check"}
  check -- "other branch, uncommitted file, main moved past it, commit already has a version, or gitops folder not clean" --> refused(["Refused: nothing else runs"])
  check -- "ok" --> s0["Stage 0: pipeline checks"]
  s0 --> s1["Stage 1: quick checks"]
  s1 --> s2["Stage 2: unit tests"]
  s2 --> s3["Stage 3: build and scan both images"]
  s3 --> release["Next version: push both images, tag the commit"]
  release --> handoff["Hand the test version to calendar-notes-gitops"]
  handoff -- "gitops run passed" --> move["Move main forward, delete the test branch"]
  handoff -- "gitops run failed, in its tests or anywhere else" --> gitopsfailed(["Failed: the branch is kept, main stays put, the version is freed"])
  move --> passed(["Passed: the folder is on main"])
  s0 & s1 & s2 & s3 & release & handoff -- "fails" --> failed(["Failed: the branch is kept, main stays put"])
```

### Script tests
`npm run test:scripts` tests `pipeline.sh` itself, with no Docker, registry or cluster. Stage 1 runs them, so a failing script test stops the run. Without the bats submodules, a run by hand skips them with a warning and passes, but a pipeline run fails, naming how to fetch them.

- **Behavioral tests** (`scripts/tests/pipeline-run.bats`) run the whole script in a throwaway git repo, with a throwaway gitops folder next to it whose `pin.sh` is a mock. Mock tools in `scripts/tests/fakes/` take the place of `npm`, `docker`, `trivy` and `curl`: they record each call and pass, and the mock `curl` plays the registry. The tests check a release on a test branch: the image is pushed with the next version, the test image is built from `e2e.Dockerfile`, scanned and pushed with the same version, the commit gets its version tag, `pin.sh` gets the app's name `web`, the version, the registry's fingerprint and both image lines, the local versioned image is removed, and the run fails when the registry gives no fingerprint or the pin fails. They also check the branch check: a run on another branch, such as `dev`, with an uncommitted file, on a branch that `main` has moved past, on a commit that already has a version, or while the gitops folder can't take a test version, is refused before anything is built; that a pass moves `main` forward to the tested commit, which carries the version tag, and deletes the test branch; and that a failed run leaves `main` and the branch alone. They also check that a run whose `calendar-notes-gitops` run failed keeps `main` and the branch and removes its version tag, and that one that moved `main` keeps it.

The mocks come first on each test's own `PATH` only, so a test never reaches the real tools. Bats, `bats-support` and `bats-assert` are pinned git submodules in `scripts/tests/bats/` and `scripts/tests/test_helper/`. To move to a newer bats, check out its new tag in the submodule and commit the change.

The submodules were added once, with these commands from the repo root. A fresh clone doesn't need them: `git clone --recurse-submodules` or `git submodule update --init` fetches them.
```sh
git submodule add https://github.com/bats-core/bats-core.git scripts/tests/bats
git submodule add https://github.com/bats-core/bats-support.git scripts/tests/test_helper/bats-support
git submodule add https://github.com/bats-core/bats-assert.git scripts/tests/test_helper/bats-assert
```
Each one is then pinned to a release tag, by checking out the tag in the submodule and committing the change.

### Starting on a test branch
Git hooks in `.githooks/` start the pipeline on their own whenever a test branch changes: a commit, a merge (fast-forward or not) or a rebase. The command waits for the run and shows its output. A change on any other branch starts nothing. A commit on `main`, including a merge commit, is refused, because `main` only moves when a run passes. Switch the hooks on once in each copy of the repo:

```sh
npm run hooks:on
```

This points git's `core.hooksPath` setting at `.githooks/`, and sets `branch.main.mergeoptions` to `--no-ff`, so a merge on `main` is refused (see below). The hooks are plain `sh` scripts, so they work wherever git does. To check that they are on, `git config --get core.hooksPath` should print `.githooks`.

Changes are made on `dev`, where a commit starts nothing. When a change is ready, put it on a branch named `test/<name>`, such as `test/month-view`. Making a branch alone starts nothing, so make the test branch from `main`, then merge `dev` into it: that merge starts the run. A run that passes commits its changelog section and moves `main` forward to that commit, right after the tested one, deletes the test branch and leaves the folder on `main`. A failed run keeps its branch, to look into. A merge on `main` is refused too: `branch.main.mergeoptions` set to `--no-ff` makes `git merge <branch>` on `main` always make a merge commit, which `pre-merge-commit` refuses, even when `main` is only behind. Other ways of moving `main` by hand, such as `git reset` or `git branch -f`, are not blocked, so only the pipeline should move `main`.

| Hook | When git runs it | What it does |
|---|---|---|
| `pre-commit` | Before a commit | Refuses the commit when the branch is `main` |
| `commit-msg` | After the message is written | Refuses a message without a type (see Commit messages) |
| `pre-merge-commit` | Before a merge that makes its own commit | Refuses the merge commit when the branch is `main`. Such a merge doesn't run `pre-commit` |
| `post-commit` | After a commit | Runs the pipeline when the branch is a test branch |
| `post-merge` | After a merge or pull | Runs the pipeline when the branch is a test branch. A merge doesn't run `post-commit` |
| `post-rewrite` | After a rebase or an amend | Runs the pipeline after a rebase of a test branch. An amend is skipped, because it already runs `post-commit` |

Stages run fastest first, and a failing stage stops the run.

| Stage | What runs | What stops the run |
|---|---|---|
| Branch check | Checks that the run is on a test branch, that every file is committed, that `main` has not moved since the branch began, that the commit has no version yet, that every commit on the branch has a typed message (see Commit messages), and that `calendar-notes-gitops` can take a test version now (`pin.sh --check`) | A commit message without a type; Any other branch, such as `dev`; an uncommitted or untracked file; `main` having moved, because the two changes were never tested together (bring the branch up to date with `main`, which starts a fresh run); a commit that already has a version, such as one whose run moved `main` (add a new commit, such as an empty one, to run again); or a `calendar-notes-gitops` folder with uncommitted changes (commit or put away that work, then start the run again) |
| 0. Pipeline checks | `npm run format:check:pipeline` | A badly formatted `pipeline.sh` |
| 1. Quick checks | `npm run format:check`, `npm run typecheck`, `npm run lint`, `npm run audit`, `npm run test:scripts` | A badly formatted file, a type error, a lint or code analysis error, a high or critical security finding, or a failing script test or missing bats submodules. Lint warnings and lower security findings are only shown |
| 2. Unit tests | `npm test` | A failing test. Coverage is shown but never stops the run |
| 3. Build | `docker build --provenance=false -t calendar-notes-web:build .` and the test image, `docker build --provenance=false -f e2e.Dockerfile -t calendar-notes-web-e2e:build .`, then a Trivy scan of each. Passing images get the next version, are pushed to the registry, and their commit is tagged. The version is then sent to `calendar-notes-gitops` as a test version | A failing image build, a high or critical security finding in the web image, or one in the test image that already has a fix, a failing push, a version that the registry already has, a test version that can't be sent, such as when the registry gives no fingerprint for the version, or a `calendar-notes-gitops` run on it that fails in any way, which keeps `main` where it was. Only high and critical findings are shown; the image scanner in the cluster records the lower ones for running images |
| Move main | Adds the version's changelog section and commits it (see Changelog), then moves `main` forward to that commit, which only ever fast-forwards it, switches the folder to `main`, and deletes the test branch | `main` can't be fast-forwarded |

Stage 3 needs Docker, [Trivy](https://trivy.dev), a local image registry at `localhost:5001` and the `calendar-notes-gitops` repo. The first scan downloads Trivy's list of known problems, so it takes longer.

The build names the image `calendar-notes-web:build`, and the test image `calendar-notes-web-e2e:build`. After passing scans, the script gives both the next version (see Image), pushes them as `localhost:5001/calendar-notes-web:<version>` and `localhost:5001/calendar-notes-web-e2e:<version>`, and tags the commit `v<version>`, as an annotated tag with the message `Version <version>`, whose tagger is git's configured user. After the test version is sent, it removes the local versioned names, and each previous build's image when this build made a new one, so only the two `:build` names stay on the machine. A run that fails after the first build removes both `:build` names too, so they only ever belong to builds that were sent on.

### Test version
The last step of stage 3 offers the new version to the deploy side. After the push, the script asks the registry for both images' fingerprints, whether or not the registry held them before, and the run fails when it gives none. It then hands the app's name, `web`, the version, the web image's fingerprint and the image lines (below) to `calendar-notes-gitops`'s `pin.sh`, which pins them on that repo's own test branch, `test/web-<version>`. Only `calendar-notes-gitops` writes its own desired state, so this script knows nothing of that repo's files or branches. The pin names the image as `<name>:<version>@<fingerprint>`, so the cluster runs exactly that build even if a node holds another image under the same version.

The test image holds the end-to-end tests, built from `e2e.Dockerfile` on a slim Node image on Debian 13 (`node:24-trixie-slim`). It adds only what the tests use: the `@playwright/test` and `@axe-core/playwright` packages and Chromium's headless shell, with the system libraries that browser needs. The tests run in desktop Chromium only, so Firefox, WebKit and a full Chromium are left out, which keeps the image small and its scan short. A test that needs another browser, or imports app code from `src/`, would need those added there. The system libraries come from Debian at build time, and that step runs again once a day (see [Base image](#base-image)), so newer patch versions of them are picked up. `calendar-notes-gitops` runs it at the same version as the web image it tests, with `BASE_URL` set to the test stack, so it needs no copy of this repo. The Playwright version in `e2e.Dockerfile` must match the `@playwright/test` version in `package-lock.json`, so change both together, and its `@axe-core/playwright` version matches the lock file too. The test image is scanned the same way, except that its high and critical pass uses Trivy's `--ignore-unfixed`, so only findings that already have a fix stop the run: it is never deployed, and its browser libraries always carry some findings with no fix yet. `e2e.Dockerfile` upgrades the base image's packages first, so every released fix is in. It removes npm once Playwright is installed, because the image never needs it again and the libraries npm bundles would only bring findings that a rebuild can't fix.

The image lines go into the pin's commit message, one for each image, and `calendar-notes-gitops`'s image cleanup reads them. On the same day, Docker's build cache gives a commit that leaves a built image unchanged, such as a change to the end-to-end tests only for the web image, a change to the app only for the test image, or an exact undo, the same image as an earlier version, and two versions then share one image in the registry. The images are built without the build record (provenance) that Docker attaches by default, because the record holds the build time and would give every build its own fingerprint. So before the push, the script asks the registry whether it already holds each image, by its local image ID:

- `Web image: <digest> (for cleanup purpose)` or `Web e2e image: <digest> (for cleanup purpose)`: a new image, with its registry fingerprint. If its tests fail, image cleanup removes it by that fingerprint.
- `Web image: Existing image reused (no cleanup needed)` or `Web e2e image: Existing image reused (no cleanup needed)`: an earlier version has the same image. Image cleanup keeps it, because removing it would remove that version too.

If the registry can't answer, the run fails before the push.

- The script looks for `calendar-notes-gitops` in the folder next to this repo. Set `GITOPS_REPO` to use another folder. A run started by a hook takes it from this copy's own git config when it is not already set, so set it once with `git config pipeline.gitopsRepo <gitops-dir>`. It stays in `.git/config`, which is never committed.
- `pin.sh` works in the `calendar-notes-gitops` folder. The branch check first asks it, with `pin.sh --check`, whether that folder can take a test version, so a folder with uncommitted changes stops the run before anything is built. At the hand-off, `pin.sh` starts that repo's own pipeline on the test version, and this run waits for it and shows its output. `main` moves only when that run passes. When it fails, in its end-to-end tests or anywhere else, such as on a stopped cluster, this run fails before `main` moves, the test branch is kept, and the version's tag is removed, while that repo's image cleanup frees the version's names in the registry, so the next run uses the same version. Once the cause is fixed, start the run again on the branch, such as with `.githooks/start-pipeline`, or with a new commit. This script changes neither that repo's main branch nor the promoted desired state. How the pin is made is in that repo's README.
- If the test version can't be sent, such as when that folder got uncommitted changes during this run, the run fails, and `pin.sh` leaves nothing behind. The version's tag is removed, but its images stay in the registry, so the next run stops at the version check until they are removed by hand (see Image).

The script prints each stage's result and time, and exits with a non-zero code when a stage fails.

## Commit messages

Every commit message follows [Conventional Commits](https://www.conventionalcommits.org/): a type, then `: ` and a short summary, such as `feat: add the week view`. A scope in brackets and a `!` for a breaking change are optional, such as `fix(form): keep the date on edit` or `feat!: drop the old storage`. Only the first line is checked; the body below it is free.

| Type | Use it for | Changelog heading |
|---|---|---|
| `fix(security)` | A security fix | Security |
| `feat` | A new feature | Added |
| `fix` | A bug fix | Fixed |
| `refactor`, `perf` | A code change that adds no feature and fixes no bug, or one that makes it faster | Changed |
| `docs`, `test`, `ci`, `chore`, `build`, `style`, `revert` | Docs, tests, the pipeline and other upkeep | Other |

`scripts/commit-message.sh` holds the rule. The `commit-msg` hook refuses a message without a type as you commit, and the pipeline's branch check refuses a test branch holding one, which also catches commits made with the hooks off. Git's own merge messages, which start with `Merge `, are let through. To check a branch before its run: `./scripts/commit-message.sh --range main..HEAD`.

### Changelog

`CHANGELOG.md` gets a section for each passed run, named after its version, such as `web 1.0.2 (2026-12-06)`, newest first. The pipeline writes it as its last step before `main` moves: [git-cliff](https://git-cliff.org/) builds it from the commit messages since the last changelog commit, grouped under the headings above, as `cliff.toml` sets out. The pipeline commits it as `docs: changelog for <name>` with the hooks off, so it starts no run, and `main` then moves forward to that commit, right after the tested one. A failed run adds no section.

The pipeline needs git-cliff 2.14 or later. Download it from its [releases page](https://github.com/orhun/git-cliff/releases) and point this copy at it once; the setting stays in `.git/config`, which is never committed:
```sh
git config pipeline.gitCliff <tools-dir>/git-cliff
```
A run started by a hook takes `CLIFF` from that setting when it is not already set. Without either, the pipeline uses the git-cliff on the PATH.

## Image
The web repo is packaged as an image: a `Dockerfile` builds it, and nginx serves it on port 80. Needs Docker and a local image registry at `localhost:5001`.

Text files are sent compressed: the page, scripts, styles, JSON and SVG. The build makes a ready-made Brotli (`.br`) and gzip (`.gz`) copy of each one at the highest level, with `vite-plugin-compression2`, and nginx sends the copy as it is: Brotli, which is smaller, to browsers that accept it, otherwise gzip, and the plain file to browsers that accept neither. A text file without a ready-made copy is compressed as it is sent, at level 5, with Brotli or gzip in the same order. Sending ready-made `.br` files needs nginx's Brotli module, which nginx's own image lacks, so the image uses Alpine's nginx package and its Brotli module package (see Base image). The `compression` end-to-end test checks each of the three answers, and that the compressed files arrive as built.

nginx also sends security headers with every response, such as a content security policy that allows only the app's own files. See `SECURITY.md`. The `security-headers` end-to-end test checks them.

nginx records each request as one structured event, a JSON object in the `event` format set in `nginx.conf`, with the fields `time`, `method`, `path`, `status`, `bytes` and `request_time`. It writes each event to the console, for a log collector to send to a log store. It also sends each event over syslog to `127.0.0.1:5531`, for a log reader running beside it to turn into request, error and response time numbers. If nothing listens there, the event is dropped and serving carries on. The cluster's health check requests, which carry the `kube-probe` browser name, are left out of both. The log reader and its copy of the field names live in the `calendar-notes-gitops` repo. A change to the fields is made there first, with the reader accepting both the old and the new fields, and then here.

The pipeline gives each image its version (see Pipeline). A version has three numbers: major, minor and patch.

- Major and minor are set by hand, as the `version` in `package.json`. Its patch number is not used.
- The patch number is automatic. A passing run takes the newest `v<major>.<minor>.<patch>` tag in git and adds one. The first version of a new major or minor ends in 0.
- One version per commit. A commit that already has a version gets no second one: the branch check refuses it, so a new image needs a new commit.
- A version that reached `main` is never reused. A run that tags its commit but ends before `main` moves removes the tag again, so the next run, on the same commit or a new one, uses the same version. When `calendar-notes-gitops`'s end-to-end tests failed, that repo's image cleanup frees the version's names in the registry too. The run fails when the registry already has the version it worked out.

### Base image
The image that ships is built on Alpine's 3.25 line, `alpine:3.25`, with no digest, and installs nginx and its Brotli module from Alpine's own packages, nginx 1.30 in this line. Alpine's packages are used rather than nginx's image because nginx's image has no Brotli module. Each build runs with `--pull`, so it checks the registry for a newer image in the line and downloads it only when there is one. The same commit can then build on a different base over time.

The build also runs `apk upgrade`, so the system packages inside the image can be newer than the base. The pipeline passes the day's date in UTC to the build as `UPGRADE_DAY`, just before that step, so the upgrade runs again on the first build of each day, and later builds that day reuse its result. Package fixes then arrive within a day, without waiting for a new base image. The test image's `apt-get upgrade` step works the same way. The build stage's node image is not pinned either, because it is not part of the image that ships.

A move to another Alpine line, such as 3.26, changes the `FROM` line of the final stage, and the nginx version comes with it, so check that line's nginx version first. The move is committed on its own.

### Versions
List the versions given out so far, newest first:
```sh
git tag --list 'v*' --sort=-version:refname
```

Check which versions the registry has:
```sh
curl -s http://localhost:5001/v2/calendar-notes-web/tags/list
```

## Load test
`load-test/visit.js` is a [k6](https://grafana.com/docs/k6/latest/) load test of the web server. It is run by hand, not by the pipeline, against a running stack: for example after a change to `nginx.conf` or to the size of the built files. Each virtual visitor loads the page, then the script and styles it names, asking for compression as a browser does, and pauses a second before the next visit. The visitors climb to 50 over a minute, stay at 50 for a minute, then ramp down over a minute.

The run fails when any request fails, when a check fails (the page, script or styles not answering 200, or the page naming no script or styles), or when 95% of requests take longer than 200 ms.

Run it from k6's image, with the web app's address as the container sees it:
```sh
docker run --rm -i -e BASE_URL=<address> grafana/k6:2.4.0 run - < load-test/visit.js
```

Watch the web pod while it runs: its memory and processor use on the dashboards, and its restarts in `kubectl -n <namespace> get pods`. When the load tool and the cluster share one machine, they share its processor too, so the times are a rough guide rather than exact.

## View timing
`view-timing/` times how fast the day, week and month views draw their cards when the browser holds many events. Each view reads every stored event and then keeps the days it shows, so its speed depends on how many events are stored, not only on how many it shows. It is run by hand against a running web app, such as after a change to the data layer or the views, and never by the pipeline: its own Playwright config keeps it apart from the end-to-end tests and the test image.

It opens the app once, then writes 5,000 events straight into the app's browser storage: 10 on each weekday over about two years around today, the upper end of one person's busy calendar. It then slows Chromium's processor 4 times, as Lighthouse does to stand in for a phone, and times:

- the first load of the day view, from the start of the page load until its cards show. The events fall on weekdays only, so at a weekend it times the Friday before instead of today;
- a tap on the Day, Week and Month tabs, from the tap until that view's cards show. Each tap starts from a fresh load of another view, so the target view has nothing cached.

Each timing runs 5 times. The output gives the middle result of each next to the 200 ms mark, Google's "good" time for a page to respond to a tap, with every run's result after it. A timing over the mark is marked `OVER`, but the run still passes, because it measures rather than gates. Run it with the web app's address, and Chromium installed once with `npx playwright install chromium`:

```sh
BASE_URL=<address> npm run time:views
```

To time a fresh test stack, start it with `calendar-notes-gitops`'s `test-stack.sh`, which creates the stack, runs one command and wipes the stack afterwards, pass or fail. The test stack answers at `https://localhost:8081`, through the https proxy that `calendar-notes-platform` installs. From the folder holding both repos, with this repo checked out next to `calendar-notes-gitops` as `web`:

```sh
cd gitops && PIPELINE_KUBECONFIG=<key-file> PIPELINE_CERTIFICATE=<cert-dir>/calendar-notes.crt ./scripts/test-stack.sh sh -c 'cd ../web && BASE_URL=https://localhost:8081 npm run time:views'
```

`<key-file>` is the pipelines' login, made by `calendar-notes-infra`, and `<cert-dir>/calendar-notes.crt` is the https certificate the proxy serves, made as `calendar-notes-platform`'s README describes. When `kubectl` is not on the `PATH`, name it in `KUBECTL`. The stack runs the web version pinned on `calendar-notes-gitops`'s `main`, so check that version before comparing runs.

### Import timing
`view-timing/import.spec.ts` times importing an export file of 5,000 events, then one of 20,000, about eight years of a busy calendar. Before each import it writes as many events straight into the app's browser storage, so the import has to replace them all, and it slows the processor 4 times as above. The app asks before it replaces the stored events, so each import is timed in two parts that leave out the time a person takes to answer:

- the check, from choosing the file until the question shows, while the app reads and checks every event in the file;
- the replace, from the tap on Replace until the imported events show, while the app swaps every stored event and redraws the week view.

Each size runs 5 times. The output gives the middle total next to the 1 s mark, the time after which a person loses their train of thought, then that run's two parts and every run's total. A total over the mark is marked `OVER`, but the run still passes. `npm run time:views` runs it with the view timings; to run only the import timing, name its file:

```sh
BASE_URL=<address> npm run time:views -- import.spec.ts
```

To time only the import on a fresh test stack, set up as above:

```sh
cd gitops && PIPELINE_KUBECONFIG=<key-file> PIPELINE_CERTIFICATE=<cert-dir>/calendar-notes.crt ./scripts/test-stack.sh sh -c 'cd ../web && BASE_URL=https://localhost:8081 npm run time:views -- import.spec.ts'
```

The timings depend on the machine, so compare runs made on the same machine.
