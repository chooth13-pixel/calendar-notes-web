# calendar-notes-web

The React app, served by nginx. It owns the seed data.

## Contents
- [Getting started](#getting-started)
- [npm scripts](#npm-scripts)
  - [Allow list](#allow-list)
- [Data layer](#data-layer)
- [Pipeline](#pipeline)
  - [Script tests](#script-tests)
  - [Starting on main](#starting-on-main)
  - [Test version](#test-version)
- [Image](#image)
  - [Base image](#base-image)
  - [Versions](#versions)

## Getting started
Needs Node 24 or later.

```
npm install
npm run dev
```

The script tests use bats, kept as git submodules in `scripts/tests/`. Clone with `git clone --recurse-submodules <url>`, or fetch them in an existing copy with `git submodule update --init`.

## npm scripts
| Command | What it does |
|---|---|
| `npm run format:check` | Checks the code layout with Prettier and changes nothing. Markdown is left out |
| `npm run format` | Fixes the code layout in place |
| `npm run typecheck` | Type check with TypeScript |
| `npm run lint` | Lint, plus code analysis (sonarjs) and risky-code checks (security) |
| `npm run audit` | Looks for known problems in the libraries. Fails on high or critical findings, except those on the allow list, and shows the rest |
| `npm test` | Unit tests with Vitest, with a coverage report. It also runs the tests of the scripts in `scripts/` |
| `npm run test:scripts` | Tests of `pipeline.sh` with [bats](https://github.com/bats-core/bats-core) (see Script tests below). Shows each test file's passed and failed counts, followed by only its failed tests, with why they failed, and last the total. `npm run test:scripts -- --formatter tap` lists every test. Without the bats submodules, it skips them with a warning and passes |
| `npm run test:e2e` | End-to-end tests with Playwright, in desktop Chromium, against a running web app. Needs `BASE_URL`, such as `BASE_URL=http://localhost:<port> npm run test:e2e`, and Chromium installed once with `npx playwright install chromium`. It never starts a server. The pipeline also packs these tests into the test image (see Test version) |
| `npm run build` | Builds the web repo into `dist/` |
| `npm run format:check:pipeline` | Checks the layout of `pipeline.sh` with shfmt's rules, run through Prettier by `prettier-plugin-sh`, and changes nothing |
| `npm run format:pipeline` | Fixes the layout of `pipeline.sh` in place |

The app's `format:check` and `format` leave `.sh` files out. Only the two pipeline commands load the shell plugin.

`package.json` has an `overrides` entry that makes every tool use `minimatch` 11, the version with a security fix. `typescript-eslint` and `eslint-plugin-sonarjs` still ask for version 10. Remove the entry once both ask for version 11 or later, and check with `npm audit` that it stays clean.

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
| `event-store.ts` | The event's type, `CalendarEvent`, and `EventStore`, the interface the rest of the app uses: `add`, `get`, `list`, `update` and `delete`. It knows nothing of IndexedDB or React, so another store, such as one that talks to a server, can take its place |
| `open-event-store.ts` | `openEventStore()`, the one place that picks and opens the store. It gives back an `EventStore`, today the IndexedDB one |
| `indexeddb-event-store.ts` | `IndexedDbEventStore`, which keeps events in the database `calendar-notes` (version 1), in one object store, `events`, keyed by `id`. `IndexedDbEventStore.open()` is the only way to make one, so every store has an open database |

An event has these fields:

| Field | What it holds |
|---|---|
| `id` | Made by the store with `crypto.randomUUID()`, which browsers offer only on HTTPS or `localhost` pages |
| `title` | Required |
| `date` | A calendar day as text, such as `2026-11-03`. It is never turned into a moment in time, so it stays the same day in every time zone |
| `notes`, `color` | Optional |
| `createdAt`, `updatedAt` | Set by the store, as UTC text, such as `2026-12-03T09:30:00.000Z` |

- `update(id, changes)` merges in only the given fields and moves `updatedAt` on. It reads and writes in one transaction, so another tab can't change or delete the event in between. For an id with no event, it fails with `Event not found`.
- `delete(id)` succeeds even when no event has that id.
- The unit tests run against [fake-indexeddb](https://github.com/dumbmatter/fakeIndexedDB), with a fresh database per test. The time zone tests save in one zone and read in another, by setting `process.env.TZ` during the test, which Node applies at once.

## Pipeline
A plain local script in this repo, `pipeline.sh`. Run it by hand from the root of this repo:

```sh
./scripts/pipeline.sh
```

Its script conventions are in [SCRIPTS.md](SCRIPTS.md). Its test conventions are in [TESTS.md](TESTS.md).

### Script tests
`npm run test:scripts` tests `pipeline.sh` itself, with no Docker, registry or cluster. Stage 1 runs them, so a failing script test stops the run. A copy without the bats submodules skips them with a warning instead, and stage 1 passes, so a run in such a copy leaves `pipeline.sh` untested.

- **Behavioral tests** (`scripts/tests/pipeline-run.bats`) run the whole script in a throwaway git repo, with a throwaway gitops folder next to it whose `pin.sh` is a mock. Mock tools in `scripts/tests/fakes/` take the place of `npm`, `docker`, `trivy` and `curl`: they record each call and pass, and the mock `curl` plays the registry. The tests check a release on main: the image is pushed with the next version, the test image is built from `e2e.Dockerfile`, scanned and pushed with the same version, the commit gets its version tag, `pin.sh` gets the app's name `web`, the version, the registry's fingerprint and both image lines, the local versioned image is removed, and the run fails when the registry gives no fingerprint or the pin fails.

The mocks come first on each test's own `PATH` only, so a test never reaches the real tools. Bats, `bats-support` and `bats-assert` are pinned git submodules in `scripts/tests/bats/` and `scripts/tests/test_helper/`. To move to a newer bats, check out its new tag in the submodule and commit the change.

The submodules were added once, with these commands from the repo root. A fresh clone doesn't need them: `git clone --recurse-submodules` or `git submodule update --init` fetches them.
```sh
git submodule add https://github.com/bats-core/bats-core.git scripts/tests/bats
git submodule add https://github.com/bats-core/bats-support.git scripts/tests/test_helper/bats-support
git submodule add https://github.com/bats-core/bats-assert.git scripts/tests/test_helper/bats-assert
```
Each one is then pinned to a release tag, by checking out the tag in the submodule and committing the change.

### Starting on main
Git hooks in `.githooks/` start the pipeline on their own whenever a change reaches the main branch: a commit, a merge (fast-forward or not) or a rebase. The command waits for the run and shows its output. A commit on any other branch starts nothing. Switch the hooks on once in each copy of the repo:

```sh
npm run hooks:on
```

This points git's `core.hooksPath` setting at `.githooks/`. The hooks are plain `sh` scripts, so they work wherever git does. To check that they are on, `git config --get core.hooksPath` should print `.githooks`.

To bring another branch's work into main, use `git merge <branch>` on main. When main is only behind, `git rebase <branch>` on main just moves main forward, and git runs none of these hooks, so no run starts.

| Hook | When git runs it | What it does |
|---|---|---|
| `post-commit` | After a commit | Runs the pipeline when the branch is main |
| `post-merge` | After a merge or pull | Runs the pipeline when the branch is main. A merge doesn't run `post-commit` |
| `post-rewrite` | After a rebase or an amend | Runs the pipeline after a rebase of main. An amend is skipped, because it already runs `post-commit` |

Stages run fastest first, and a failing stage stops the run.

| Stage | What runs | What stops the run |
|---|---|---|
| 0. Pipeline checks | `npm run format:check:pipeline` | A badly formatted `pipeline.sh` |
| 1. Quick checks | `npm run format:check`, `npm run typecheck`, `npm run lint`, `npm run audit`, `npm run test:scripts` | A badly formatted file, a type error, a lint or code analysis error, a high or critical security finding, or a failing script test. Lint warnings and lower security findings are only shown |
| 2. Unit tests | `npm test` | A failing test. Coverage is shown but never stops the run |
| 3. Build | For a new commit with no uncommitted changes: `docker build --provenance=false -t calendar-notes-web:build .` and the test image, `docker build --provenance=false -f e2e.Dockerfile -t calendar-notes-web-e2e:build .`, then a Trivy scan of each. Passing images get the next version, are pushed to the registry, and their commit is tagged. The version is then sent to `calendar-notes-gitops` as a test version | A failing image build, a high or critical security finding in the web image, or one in the test image that already has a fix, a failing push, a version that the registry already has, or a test version that can't be sent, such as when the registry gives no fingerprint for the version. Lower findings are only shown |

Stage 3 runs only on the main branch, and needs Docker, [Trivy](https://trivy.dev), a local image registry at `localhost:5001` and the `calendar-notes-gitops` repo. A run on any other branch ends after the unit tests. The first scan downloads Trivy's list of known problems, so it takes longer.

The build names the image `calendar-notes-web:build`, and the test image `calendar-notes-web-e2e:build`. After passing scans, the script gives both the next version (see Image), pushes them as `localhost:5001/calendar-notes-web:<version>` and `localhost:5001/calendar-notes-web-e2e:<version>`, and tags the commit `v<version>`, as an annotated tag with the message `Version <version>`, whose tagger is git's configured user. After the test version is sent, it removes the local versioned names, and each previous build's image when this build made a new one, so only the two `:build` names stay on the machine. A run that fails after the first build removes both `:build` names too, so they only ever belong to builds that were sent on. The script skips the whole stage (the build, the scan, the version, the push, the tag and the test version) when the branch isn't `main`, when the folder has uncommitted changes, or when the commit already has a version. A skip prints one `SKIPPED: Stage 3: build.` line with the reason, and the run still passes.

### Test version
The last step of stage 3 offers the new version to the deploy side. After the push, the script asks the registry for both images' fingerprints, whether or not the registry held them before, and the run fails when it gives none. It then hands the app's name, `web`, the version, the web image's fingerprint and the image lines (below) to `calendar-notes-gitops`'s `pin.sh`, which pins them on that repo's own test branch, `test/web-<version>`. Only `calendar-notes-gitops` writes its own desired state, so this script knows nothing of that repo's files or branches. The pin names the image as `<name>:<version>@<fingerprint>`, so the cluster runs exactly that build even if a node holds another image under the same version.

The test image holds the end-to-end tests, built from `e2e.Dockerfile` on a slim Node image on Debian 13 (`node:24-trixie-slim`). It adds only what the tests use: the `@playwright/test` package and Chromium's headless shell, with the system libraries that browser needs. The tests run in desktop Chromium only, so Firefox, WebKit and a full Chromium are left out, which keeps the image small and its scan short. A test that needs another browser, or imports app code from `src/`, would need those added there. The system libraries come from Debian at build time, so a rebuild can pick up newer patch versions of them. `calendar-notes-gitops` runs it at the same version as the web image it tests, with `BASE_URL` set to the test stack, so it needs no copy of this repo. The Playwright version in `e2e.Dockerfile` must match the `@playwright/test` version in `package-lock.json`, so change both together. The test image is scanned the same way, except that its high and critical pass uses Trivy's `--ignore-unfixed`, so only findings that already have a fix stop the run: it is never deployed, and its browser libraries always carry some findings with no fix yet. `e2e.Dockerfile` upgrades the base image's packages first, so every released fix is in.

The image lines go into the pin's commit message, one for each image, and `calendar-notes-gitops`'s image cleanup reads them. Docker's build cache gives a commit that leaves a built image unchanged, such as a change to the end-to-end tests only for the web image, a change to the app only for the test image, or an exact undo, the same image as an earlier version, and two versions then share one image in the registry. The images are built without the build record (provenance) that Docker attaches by default, because the record holds the build time and would give every build its own fingerprint. So before the push, the script asks the registry whether it already holds each image, by its local image ID:

- `Web image: <digest> (for cleanup purpose)` or `Web e2e image: <digest> (for cleanup purpose)`: a new image, with its registry fingerprint. If its tests fail, image cleanup removes it by that fingerprint.
- `Web image: Existing image reused (no cleanup needed)` or `Web e2e image: Existing image reused (no cleanup needed)`: an earlier version has the same image. Image cleanup keeps it, because removing it would remove that version too.

If the registry can't answer, the run fails before the push.

- The script looks for `calendar-notes-gitops` in the folder next to this repo. Set `GITOPS_REPO` to use another folder. A run started by a hook takes it from this copy's own git config when it is not already set, so set it once with `git config pipeline.gitopsRepo <gitops-dir>`. It stays in `.git/config`, which is never committed.
- `pin.sh` works in the `calendar-notes-gitops` folder itself, so the test version is refused while that folder has uncommitted changes. Its pin commit starts that repo's own pipeline, and this run waits for it and shows its output. This script changes neither that repo's main branch nor the promoted desired state. How the pin is made is in that repo's README.
- If the test version can't be sent, the run fails, and `pin.sh` leaves nothing behind. The images stay in the registry and its version is not reused, so a new test version needs a new commit.

List the test versions that have not passed:

```sh
git -C <gitops-dir> branch --list 'test/*'
```

The script prints each stage's result and time, and exits with a non-zero code when a stage fails.

## Image
The web repo is packaged as an image: a `Dockerfile` builds it, and nginx serves it on port 80. Needs Docker and a local image registry at `localhost:5001`.

nginx records each request as one structured event, a JSON object in the `event` format set in `nginx.conf`, with the fields `time`, `method`, `path`, `status`, `bytes` and `request_time`. It writes each event to the console, for a log collector to send to a log store. It also sends each event over syslog to `127.0.0.1:5531`, for a log reader running beside it to turn into request, error and response time numbers. If nothing listens there, the event is dropped and serving carries on. The cluster's health check requests, which carry the `kube-probe` browser name, are left out of both. The log reader and its copy of the field names live in the `calendar-notes-gitops` repo. A change to the fields is made there first, with the reader accepting both the old and the new fields, and then here.

The pipeline gives each image its version (see Pipeline). A version has three numbers: major, minor and patch.

- Major and minor are set by hand, as the `version` in `package.json`. Its patch number is not used.
- The patch number is automatic. A passing run on the main branch takes the newest `v<major>.<minor>.<patch>` tag in git and adds one. The first version of a new major or minor ends in 0.
- One version per commit. A commit that already has a version gets no second one, so a new image needs a new commit.
- A version is never reused. The run fails when the registry already has the version it worked out.

### Base image
The image that ships is built on nginx's 1.30 alpine line, `nginx:1.30-alpine`, with no digest. The build uses the copy of that name already on this machine, so a newer nginx image in the line is used only once it is pulled. The same commit can then build on a different base over time.

The build also runs `apk upgrade`, so the system packages inside the image can be newer than the base. Docker reuses that step's earlier result while the base is unchanged, so newer package fixes arrive only with a new base image. The build stage's node image is not pinned either, because it is not part of the image that ships.

To pick up nginx's newest image in the line, pull it before the next run:
```sh
docker pull nginx:1.30-alpine
```

A move to another nginx line, such as 1.32, changes the `FROM` line of the final stage, and is committed on its own.

### Versions
List the versions given out so far, newest first:
```sh
git tag --list 'v*' --sort=-version:refname
```

Check which versions the registry has:
```sh
curl -s http://localhost:5001/v2/calendar-notes-web/tags/list
```
