# calendar-notes-web

Part of Calendar Notes, with its docs in [`calendar-notes`](https://github.com/chooth13-pixel/calendar-notes) and its sibling repos [`calendar-notes-gitops`](https://github.com/chooth13-pixel/calendar-notes-gitops), [`calendar-notes-infra`](https://github.com/chooth13-pixel/calendar-notes-infra) and [`calendar-notes-platform`](https://github.com/chooth13-pixel/calendar-notes-platform).

Calendar Notes is a date-only calendar web app: each event is a note on a day, with no times. It keeps its events in the browser and opens even when the server is off. This repo is the app itself: a React app served by nginx, built and tested by a local pipeline that hands each passing version to the GitOps repo for an end-to-end run before it can go live. The app is small on purpose; the point is how it is built, tested and shipped.

![The week view, with holidays, colors and a long title](media/screenshot.png)

- **Data stays in the browser**, in IndexedDB, behind a store interface that a server-backed store can replace later.
- **Every change is tested before `main` moves:** format, types, lint, a security audit, unit and script tests, then scans of both images and end-to-end tests in `calendar-notes-gitops`, in a throwaway test stack.
- **Fast to load:** ready-made Brotli and gzip copies of every text file, with load-time and script size budgets checked by Lighthouse on every `calendar-notes-gitops` run.
- **Works offline and for keyboard users:** a service worker keeps the app, and every view is scanned for accessibility on each end-to-end run.

What phase 1 taught, across all the repos, is on the [lessons page](https://github.com/chooth13-pixel/calendar-notes/blob/main/explanation/lessons/01-offline.md).

## Contents
- [See it run](#see-it-run)
- [Getting started](#getting-started)
- [Where it lives](#where-it-lives)
- [Checks](#checks)
- [npm scripts](#npm-scripts)
  - [Allow list](#allow-list)
  - [Scan review](#scan-review)
  - [Troubleshooting: Pipeline failure due to a scan finding](#troubleshooting-pipeline-failure-due-to-a-scan-finding)
- [Data layer](#data-layer)
  - [Schema version](#schema-version)
  - [Persistent storage](#persistent-storage)
  - [Export and import](#export-and-import)
  - [Seed data](#seed-data)
- [Views](#views)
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
- [README pictures](#readme-pictures)
- [Load test](#load-test)
- [View timing](#view-timing)
- [License](#license)

## See it run

![Moving between the day, week and month views, then adding an event](media/demo.gif)

## Getting started
Needs Node 24 or later.

```
npm install
npm run dev
```

The script tests use bats, kept as git submodules in `scripts/tests/`. Clone with `git clone --recurse-submodules <url>`, or fetch them in an existing copy with `git submodule update --init`.

Developing needs only this repo: the dev server, `npm run check` and `npm run test:scripts` run with Node alone. `npm run check` also lints the shell scripts with [ShellCheck](https://github.com/koalaman/shellcheck#installing) 0.12 and checks their layout with [shfmt](https://github.com/mvdan/sh#shfmt) 3.15 when both are installed, and skips that with a warning when they aren't; the pipeline needs both. It also scans every commit for keys, tokens and passwords with [gitleaks](https://github.com/gitleaks/gitleaks#installing) 8.30 when it is installed, and skips that with a warning when it isn't; the pipeline needs it. Releasing a version needs the rest of the setup: the pipeline hands each version to `calendar-notes-gitops`, which tests it in a throwaway test stack in the cluster that `calendar-notes-infra` builds, behind the https proxy that `calendar-notes-platform` installs, with Docker, the local image registry and the certificate in place (see [Pipeline](#pipeline)).

## Where it lives

| Folder | What it holds | Reference |
|---|---|---|
| `src/data/` | The event store, its schema upgrades, persistent storage, and export and import files | [data](reference/README.md#modules) |
| `src/views/` | The views and the parts around them: toolbar, event form, data menu, notice banner, crash screen | [views](reference/README.md#modules) |
| `src/hooks/` | React hooks that load and save events through TanStack Query | [hooks](reference/README.md#modules) |
| `src/dates/` | Calendar-day helpers: today, weeks, months, labels and moving by a day, week or month | [dates](reference/README.md#modules) |
| `src/dev/` | The dev server's seed panel and sample events | [dev](reference/README.md#modules) |
| `src/**/*.test.ts(x)`, `src/test-setup.ts` | The other unit tests, next to the code they test, and the setup run before them, which gives jsdom the `<dialog>` behaviour it lacks: opening, closing with a `close` event, and Escape cancelling | [TESTS.md](TESTS.md) |
| `e2e/` | End-to-end tests, packed into the test image. Each spec imports `test` and `expect` straight from `@playwright/test` | [TESTS.md](TESTS.md) |
| `scripts/` | `pipeline.sh`; the test runner, `script-tests.sh`; the shell, secret, docs and commit message checks; the audit check `audit-check.ts`, the scan review `scan-review.ts` and the exceptions generator `exceptions.ts`, with the npm audit steps they share in `lib/npm-audit.ts`; and the lint rule `eslint/aaa-comments.js`, which checks the tests' arrange, act, assert comments | [SCRIPTS.md](SCRIPTS.md), [TESTS.md](TESTS.md) |
| `scripts/tests/` | The script tests (`*.bats`), their shared setup (`helpers.bash`), the mock tools (`fakes/`), the unit tests of the audit check, the scan review, the exceptions generator and their shared npm audit steps (`*.test.ts`), and bats with its helpers as pinned git submodules (`bats/` and `test_helper/`) | [Script tests](#script-tests), [TESTS.md](TESTS.md) |
| `security/` | The scan review's decisions file | [Scan review](#scan-review) |
| `media/` | The scripts that make this README's pictures, and the ffmpeg image recipe for its GIF | |
| `load-test/`, `view-timing/` | Load and timing checks, run by hand. The k6 load test is a load plan with pass rules, not a test of behaviour, so the test conventions don't apply to it | [Load test](#load-test) |

## Checks
From `npm run check` on web 1.0.39, in the order the pipeline runs them:

```
3 vulnerabilities found, 0 block the run.
scripts/tests/pipeline-run.bats: 16 passed, 0 failed.
 Test Files  34 passed (34)
      Tests  330 passed (330)
File               | % Stmts | % Branch | % Funcs | % Lines |
All files          |   90.52 |    87.36 |   93.16 |   91.08 |
```

The end-to-end suite has 28 tests in 9 files, run in the test stack by every `calendar-notes-gitops` run.

## npm scripts
| Command | What it does |
|---|---|
| `npm run check` | Runs the checks of pipeline stages 0 to 2 by hand, in the same order, on any branch, and stops at the first failure. It builds nothing and moves nothing, so it suits work on `dev`. Keep it in step with the pipeline's stages 0 to 2 when either changes |
| `npm run format:check` | Checks the code layout with Prettier and changes nothing. Markdown is left out |
| `npm run format` | Fixes the code layout in place |
| `npm run typecheck` | Type check with TypeScript |
| `npm run lint` | Lint, plus code analysis (sonarjs) and risky-code checks (security) |
| `npm run docs` | Rebuilds the code reference in `reference/` (see [Code reference](#code-reference)) |
| `npm run docs:check` | Fails when an export has no doc comment, when TypeDoc warns, or when the committed `reference/` is out of date |
| `npm run audit` | Looks for known problems in the libraries. Fails on high or critical findings, except those on the [allow list](#allow-list) |
| `npm run scan-review` | Updates the scan review's decisions file, `security/exceptions.yaml` (see [Scan review](#scan-review)) |
| `npm run exceptions` | Writes the allow list, `audit-allow.json`, from the decisions file; with `-- --check`, fails when they don't match (see [Scan review](#scan-review)) |
| `npm test` | Unit tests with Vitest, with a coverage report, including the tests of the scripts in `scripts/` |
| `npm run test:scripts` | Tests of `pipeline.sh` with [bats](https://github.com/bats-core/bats-core) (see [Script tests](#script-tests)). Without the bats submodules, it skips them with a warning and passes, but in the pipeline it fails |
| `npm run test:e2e` | End-to-end tests with Playwright, in desktop Chromium, against a running web app given in `BASE_URL`. Install Chromium once with `npx playwright install chromium`. It never starts a server |
| `npm run media` | Makes this README's pictures (see [README pictures](#readme-pictures)) |
| `npm run media:gif` | Turns the recording into the README's GIF (see [README pictures](#readme-pictures)) |
| `npm run time:views` | Times the views and importing with many events stored (see [View timing](#view-timing)) |
| `npm run build` | Builds the app into `dist/` |
| `npm run check:shell` | Lints the shell scripts with ShellCheck and checks their layout with shfmt, and changes nothing (`scripts/shell-checks.sh`). Without either tool, it skips with a warning and passes, but in the pipeline it fails |
| `npm run format:shell` | Fixes the layout of the shell scripts in place with shfmt |
| `npm run check:secrets` | Scans every commit for keys, tokens and passwords with gitleaks (`scripts/secret-scan.sh`). Without gitleaks, it skips with a warning and passes, but in the pipeline it fails |

`package.json` has an `overrides` entry that makes every tool use `minimatch` 11, the version with a security fix, and gives `workbox-build` `glob` 15 to match. TypeDoc keeps `minimatch` 10 of its own, as it fails with 11; its two moderate findings don't block. Remove each part once the tools ask for version 11 themselves, and check with `npm audit` that it stays clean.

### Allow list
A high or critical advisory with no fixed version yet can go on the allow list, `audit-allow.json`, once its risk to this repo has been reviewed, so it doesn't stop every run. `scripts/audit-check.ts` reads it, and `npm run exceptions` writes it from the scan review's decisions file (see [Scan review](#scan-review)), so it isn't edited by hand. Each entry has:

| Field | What it holds |
|---|---|
| `id` | The advisory ID, such as `GHSA-xxxx-xxxx-xxxx` |
| `reason` | Why the risk is accepted for now |
| `until` | The last day the skip counts, as `YYYY-MM-DD`. After it, the advisory stops the run again until it is reviewed |

Once the fixed version is in, the next scan review drops the entry.

### Scan review
A scan review decides on every high and critical finding again, at least before the first allow list entry's end date:
```sh
npm run scan-review
```
It runs `npm audit`, which never reads the allow list, so nothing is hidden, and updates the decisions file, `security/exceptions.yaml`, which is committed. It holds one entry per finding, grouped by library, with:

- its title
- installed versions
- where they are installed
- the severity
- the fix npm audit offers

A new finding comes in as `undecided`; a decided one keeps its decision until its versions change, when it is `undecided` again with its reason kept; a finding that is gone is dropped. Its head comment explains each field and action.

The run prints what it added, reopened and dropped, and how many entries are kept and still undecided. For each undecided entry, fill in its:

- impact
- risk
- action
- reason

Then write the allow list from the decisions file, and commit both:
```sh
npm run exceptions
```
Only `accept` writes an exception, an allow list entry; the others, `not-affected` included, leave the finding to stop the run, as npm audit has no "not affected" file. The pipeline's quick checks and `npm run check` run `npm run exceptions -- --check`, which fails, naming how to fix it, when the allow list doesn't match the decisions file. Each script's header says the rest.

### Troubleshooting: Pipeline failure due to a scan finding
A run that stops at "Security scan of the libraries" names each advisory with its library. If a fixed version exists, update to it. Otherwise, accept the advisory with a decision in `security/exceptions.yaml`, not by editing `audit-allow.json`, which the quick checks refuse:
1. Run `npm run scan-review`, which adds the advisory as an `undecided` entry with its versions and install paths filled in.
2. Fill in its impact, risk and reason, set its action to `accept`, and give it an end date.
3. Run `npm run exceptions`, then commit the decisions file and the allow list.

## Data layer
The app keeps its events in the browser, in IndexedDB, through the [idb](https://github.com/jakearchibald/idb) library. The rest of the app sees only `EventStore`, an interface in `src/data/event-store.ts` with seven methods:

- `add`
- `get`
- `list`
- `update`
- `delete`
- `clear`
- `replaceAll`

It knows nothing of IndexedDB or React, so another store, such as one that talks to a server, can take its place. `openEventStore()` in `open-event-store.ts` is the one place that picks the store. Each file's details are in the [code reference](reference/README.md#modules).

Two methods have a catch worth knowing:

- `update(id, changes)` merges in only the given fields, in one transaction, so another tab can't change the event in between. For an id with no event, it fails with `Event not found`.
- `delete(id)` succeeds even when no event has that id.

An event's `date` is a calendar day as text, such as `2026-11-03`, never a moment in time, so it stays the same day in every time zone. Its `id` comes from `crypto.randomUUID()`, which browsers offer only on https or `localhost` pages.

### Schema version
An event's schema is its set of fields. `SCHEMA_VERSION` is the app's major.minor version, read from `package.json` at build time, and the IndexedDB database's own version is its major number. A minor change only adds optional fields, so an older app of the same major still opens the data and keeps fields it doesn't know: a rollback within one major is safe. A major change can't be opened by an older app, as the browser refuses a lower database version.

A schema change takes these steps:

1. **A compatible change (minor):** add the new field to `CalendarEvent` as optional, where "missing" means what an older app already does. Bump the minor number in `package.json`.
2. **A breaking change (major):** a renamed or removed field, a field that changes meaning, or a new index. Bump the major number in `package.json`, and add a step to `SCHEMA_STEPS` in `schema-upgrades.ts` keyed by the new major, if stored events need changing.
3. Add a test that saves events as the version before left them, then opens the store.
4. Update the shared event schema in `calendar-notes` (`explanation/design/schemas/event.md`).

If an upgrade step fails, the whole upgrade is cancelled and the database keeps its old version and events.

> **Side note for a browser that ran the dev server before 1.0:** its `calendar-notes` database is at version 2, which the app refuses. Delete it once with `indexedDB.deleteDatabase('calendar-notes')` in the console.

### Persistent storage
At start-up the app asks the browser to make its storage persistent, so only the user can clear it. The browser may say no; the app works the same either way, and the answer shows once in the console as `Storage: persistent`, `Storage: best-effort` or `Storage: unsupported`.

### Export and import
The toolbar's **Data** menu saves every event to `calendar-notes-<YYYY-MM-DD>.json`, and imports such a file, replacing the stored events after asking. Import checks every event and upgrades older schemas first. How imported fields are kept harmless is in [SECURITY.md](SECURITY.md).

### Seed data
The dev server (`npm run dev`) shows a small panel at the bottom of the page with a **Reset to samples** button, which replaces every stored event with a sample set around the current week. Reload the page afterwards. A real build drops the seed code altogether, and an end-to-end test checks that on every run.

## Views
The views are React components, styled with [Tailwind CSS](https://tailwindcss.com) 4. Each view has its own address, with the shown date in it, so the back button and bookmarks keep the date:

| Address | View |
|---|---|
| `/` | Goes to `/day/<today>` |
| `/day/<date>` | The day view for that date |
| `/week` | Goes to `/week/<today>` |
| `/week/<date>` | The week view for the week that holds that date, Monday to Sunday |
| `/month` | Goes to `/month/<today>` |
| `/month/<date>` | The month view for the month that holds that date |

A date in the address that isn't a real day, such as `/day/2026-11-31`, goes to today's view of the same kind, with a notice. A view that breaks while drawing shows a crash screen below a working toolbar, with **Reload** and **Go to today**, instead of a blank page.

Every view, the event form and the data menu are scanned with [axe](https://github.com/dequelabs/axe-core) against WCAG 2.2 AA on each end-to-end run, and a keyboard-only test adds and opens an event without a mouse (`e2e/accessibility.spec.ts`).

Two things to know when changing a view:

- Show a date with date-fns: `parseISO` reads `YYYY-MM-DD` as a local date, and `format` gives the same text in every browser. `new Date('YYYY-MM-DD')` reads it as UTC, and `Intl.DateTimeFormat` output differs between browsers and Node.
- Set an event's color with an inline style, not a class name: Tailwind keeps only class names it finds written out in full.

## Offline opening
A service worker, built by [vite-plugin-pwa](https://vite-pwa-org.netlify.app), keeps the page, its script and its styles in the browser, so the app opens even when the web server doesn't answer, with its events from browser storage as always. A new version downloads in the background and waits until **Reload** is tapped in the notice, so an edit in progress is never lost. Browsers allow a service worker only on https or `localhost`, and only a real build makes one, not `npm run dev`. The `offline` end-to-end test checks it.

## Code reference
The code reference in [`reference/`](reference/README.md) lists every export in `src/`, except tests, with what it does and how to call it. [TypeDoc](https://typedoc.org) builds it from the doc comments above each export, with settings in `typedoc.json`.

Each export gets a doc comment for callers: what it does, with `@example` for how to call it. A comment that gives a reason the code can't show starts with "Reason: ". After changing an export or its comment, run `npm run docs` and commit `reference/` with the change; `npm run docs:check` fails when it's out of date.

## Pipeline
A plain local script in this repo, `pipeline.sh`. It runs only on a test branch, and the git hooks start it there (see [Starting on a test branch](#starting-on-a-test-branch)). It can also be run by hand from the root of this repo, on a test branch:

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
  s2 --> s3["Stage 3: build both images"]
  s3 --> release["Next version: push both images, tag the commit"]
  release --> handoff["Hand the test version to calendar-notes-gitops"]
  handoff -- "gitops run passed" --> move["Move main forward, delete the test branch"]
  handoff -- "gitops run failed, in its tests or anywhere else" --> gitopsfailed(["Failed: the branch is kept, main stays put, the version is freed"])
  move --> passed(["Passed: the folder is on main"])
  s0 & s1 & s2 & s3 & release & handoff -- "fails" --> failed(["Failed: the branch is kept, main stays put"])
```

Stages run fastest first, and a failing stage stops the run.

| Stage | What runs | What stops the run |
|---|---|---|
| Branch check | Checks the branch, that every file is committed, that `main` has not moved since the branch began, that the commit has no version yet, that every commit message has a type, and that `calendar-notes-gitops` can take a test version now (`pin.sh --check`) | Any other branch, such as `dev`; an uncommitted file; `main` having moved (bring the branch up to date, which starts a fresh run); a commit that already has a version (add a new commit, such as an empty one); a message without a type; or a `calendar-notes-gitops` folder with uncommitted changes |
| 0. Pipeline checks | `npm run check:shell`, `check:secrets` | A ShellCheck finding or a badly laid out shell script, or ShellCheck or shfmt missing; a commit holding a key, token or password, or gitleaks missing |
| 1. Quick checks | `format:check`, `typecheck`, `lint`, `docs:check`, `exceptions -- --check`, `audit`, `test:scripts` | A badly formatted file, a type error, a lint error, an out-of-date code reference, scan exceptions that don't match the decisions file, a high or critical security finding, or a failing script test |
| 2. Unit tests | `npm test` | A failing test. Coverage is shown but never stops the run |
| 3. Build | Builds the web image and the test image, pushes both with the next version, tags the commit, and hands the version to `calendar-notes-gitops`, whose run scans both images (see [Test version](#test-version)) | A failing build, a failing push, a version the registry already has, or a failed `calendar-notes-gitops` run |
| Move main | Commits the version's changelog section (see [Changelog](#changelog)), fast-forwards `main` to it, and deletes the test branch | `main` can't be fast-forwarded |

Stage 0 needs ShellCheck, shfmt and gitleaks on the PATH, or named in `SHELLCHECK`, `SHFMT` and `GITLEAKS`; a run started by a hook takes them from these settings when they are not set:

- ShellCheck, from `git config pipeline.shellcheck <tools-dir>/shellcheck`
- shfmt, from `git config pipeline.shfmt <tools-dir>/shfmt`
- gitleaks, from `git config pipeline.gitleaks <tools-dir>/gitleaks`

Stage 3 needs Docker, a local image registry at `localhost:5001` and the `calendar-notes-gitops` repo next to this one. Set `GITOPS_REPO`, or `git config pipeline.gitopsRepo <gitops-dir>` once, to use another folder. The script prints each stage's result and time, and exits with a non-zero code when a stage fails.

### Script tests
`npm run test:scripts` tests `pipeline.sh` itself in a throwaway git repo, with mock tools in `scripts/tests/fakes/` in place of:

- `npm`
- `docker`
- `curl`
- `git-cliff`
- gitops's `pin.sh`

So it needs no Docker, registry or cluster. The tests are in `scripts/tests/pipeline-run.bats`, and their conventions in [TESTS.md](TESTS.md). Bats and its helpers are pinned git submodules; to move to a newer bats, check out its new tag in the submodule and commit the change.

### Starting on a test branch
Git hooks in `.githooks/` start the pipeline whenever a test branch changes: a commit, a merge or a rebase. A change on any other branch starts nothing, and a commit or merge commit on `main` is refused, because `main` only moves when a run passes. Switch the hooks on once in each copy of the repo:

```sh
npm run hooks:on
```

To check that they are on, `git config --get core.hooksPath` should print `.githooks`.

Changes are made on `dev`. When a change is ready, make a branch named `test/<name>` from `main`, then merge `dev` into it: that merge starts the run. A run that passes moves `main` forward and deletes the test branch; a failed run keeps its branch, to look into. Moving `main` by hand with `git reset` or `git branch -f` isn't blocked, so leave that to the pipeline.

| Hook | What it does |
|---|---|
| `pre-commit`, `pre-merge-commit` | Refuse a commit or merge commit on `main` |
| `commit-msg` | Refuses a message without a type (see [Commit messages](#commit-messages)) |
| `post-commit`, `post-merge`, `post-rewrite` | Run the pipeline on a test branch |

### Test version
After the push, the script hands these to `calendar-notes-gitops`'s `pin.sh`, which pins them on that repo's own test branch and starts its run:

- the app's name, `web`
- the version
- the web image's fingerprint
- the image lines

This run waits for it: `main` moves only when that run passes. When it fails, the version's tag is removed and that repo frees the version's names in the registry, so the next run uses the same version. How the pin and its run work is in that repo's README.

The test image holds the end-to-end tests, built from `e2e.Dockerfile` with only Chromium's headless shell, so `calendar-notes-gitops` needs no copy of this repo. Its Playwright and `@axe-core/playwright` versions must match `package-lock.json`, so change them together. `calendar-notes-gitops` scans it, stopping only on findings that already have a fix, as it is never deployed.

## Commit messages

Every commit message follows [Conventional Commits](https://www.conventionalcommits.org/): a type, then `: ` and a short summary, such as `feat: add the week view`. A scope in brackets and a `!` for a breaking change are optional. Only the first line is checked.

| Type | Use it for | Changelog heading |
|---|---|---|
| `fix(security)` | A security fix | Security |
| `feat` | A new feature | Added |
| `fix` | A bug fix | Fixed |
| `refactor`, `perf` | A code change that adds no feature and fixes no bug, or one that makes it faster | Changed |
| `docs`, `test`, `ci`, `chore`, `build`, `style`, `revert` | Docs, tests, the pipeline and other upkeep | Other |

`scripts/commit-message.sh` holds the rule. To check a branch before its run: `./scripts/commit-message.sh --range main..HEAD`.

### Changelog

`CHANGELOG.md` gets a section for each passed run, named after its version, newest first. The pipeline builds it with [git-cliff](https://git-cliff.org/) from the commit messages, grouped under the headings above, as `cliff.toml` sets out. It needs git-cliff 2.14 or later; point this copy at it once:
```sh
git config pipeline.gitCliff <tools-dir>/git-cliff
```

## Image
The `Dockerfile` builds the app into an image where nginx serves it on port 80, with settings in `nginx.conf`:

- **Compression:** text files are sent as ready-made Brotli or gzip copies, made at build time. The `compression` end-to-end test checks it.
- **Security headers:** sent with every response, such as a content security policy that allows only the app's own files. See [SECURITY.md](SECURITY.md); the `security-headers` end-to-end test checks them.
- **Request log:** one JSON event per request, written to the console and sent over syslog to `127.0.0.1:5531` for the log reader in `calendar-notes-gitops`. A change to the fields is made there first, with the reader accepting both the old and the new fields, and then here.

A version has three numbers. Major and minor are set by hand, as the `version` in `package.json`; the patch number is automatic, one more than the newest `v<major>.<minor>.<patch>` tag. Each commit gets at most one version, and a version that reached `main` is never reused.

### Base image
The image is built on `alpine:3.25` with Alpine's own nginx and Brotli module packages, as nginx's image has no Brotli module. Each build pulls a newer image in the line when there is one, and runs `apk upgrade` again on the first build of each day, so package fixes arrive within a day. A move to another Alpine line changes the final stage's `FROM` line, and brings that line's nginx version, so check it first.

### Versions
List the versions given out so far, newest first:
```sh
git tag --list 'v*' --sort=-version:refname
```

Check which versions the registry has:
```sh
curl -s http://localhost:5001/v2/calendar-notes-web/tags/list
```

## README pictures
`media/capture.spec.ts` makes this README's pictures from the sample events, with the clock fixed on one day so each run gives the same pictures:

- `media/screenshot.png`, the week view
- `media/demo.webm`, a walk through the views that adds an event

Run it after a change to how the app looks, against a built app, as the dev server shows its seed panel:

```sh
npm run build && npx vite preview --port 4173
BASE_URL=http://localhost:4173 npm run media
```

Then turn the recording into `media/demo.gif` with [ffmpeg](https://ffmpeg.org), in one of two ways.

1. **With ffmpeg installed:**

   ```sh
   ffmpeg -y -i media/demo.webm -vf "fps=10,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse" media/demo.gif
   ```

2. **With Docker, from a local ffmpeg image** built on the web image's own base, `alpine:3.25`, so it carries Alpine's current fixes rather than an older public ffmpeg image's:
   1. Build the image from `media/ffmpeg.Dockerfile`:

      ```sh
      docker build --pull --no-cache -t calendar-notes-ffmpeg:local - < media/ffmpeg.Dockerfile
      ```

   2. Optionally, scan it with [Trivy](https://trivy.dev) for high and critical findings:

      ```sh
      trivy image --severity HIGH,CRITICAL calendar-notes-ffmpeg:local
      ```

   3. Make the GIF with the image, through `media/make-gif.sh`:

      ```sh
      npm run media:gif
      ```

   Rebuild the image before the next refresh, rather than reusing an old one: `--no-cache` makes the build install the packages again, so it picks up Alpine's newest fixes even when the base image hasn't changed.

Commit the PNG and the GIF; the WebM is git-ignored.

## Load test
`load-test/visit.js` is a [k6](https://grafana.com/docs/k6/latest/) load test of the web server, run by hand against a running stack, such as after a change to `nginx.conf`. It climbs to 50 visitors and fails when any request or check fails, or when 95% of requests take longer than 200 ms:

```sh
docker run --rm -i -e BASE_URL=<address> grafana/k6:2.4.0 run - < load-test/visit.js
```

## View timing
`view-timing/` times how fast the day, week and month views draw with 5,000 events stored, on a processor slowed 4 times as for a phone, against the 200 ms mark. `view-timing/import.spec.ts` times importing 5,000 and 20,000 events against the 1 s mark. Both are run by hand, never by the pipeline, and print `OVER` past a mark without failing:

```sh
BASE_URL=<address> npm run time:views
BASE_URL=<address> npm run time:views -- import.spec.ts
```

To time a fresh test stack, run it through `calendar-notes-gitops`'s `test-stack.sh`, which creates the stack, runs one command and wipes it afterwards. The test stack answers at `https://localhost:8081`:

```sh
cd gitops && PIPELINE_KUBECONFIG=<key-file> PIPELINE_CERTIFICATE=<cert-dir>/calendar-notes.crt ./scripts/test-stack.sh sh -c 'cd ../web && BASE_URL=https://localhost:8081 npm run time:views'
```

`<key-file>` is the pipelines' login, made by `calendar-notes-infra`, and `<cert-dir>/calendar-notes.crt` is the certificate the proxy serves, made as `calendar-notes-platform`'s README describes. The timings depend on the machine, so compare runs made on the same one.

## License

MIT, see [LICENSE](LICENSE).
