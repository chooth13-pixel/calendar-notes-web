# calendar-notes-web

The React app, served by nginx. It owns the seed data.

## Getting started
Needs Node 24 or later.

```
npm install
npm run dev
```

## Checks
| Command | What it does |
|---|---|
| `npm run format:check` | Checks the code layout with Prettier and changes nothing. Markdown is left out |
| `npm run format` | Fixes the code layout in place |
| `npm run typecheck` | Type check with TypeScript |
| `npm run lint` | Lint, plus code analysis (sonarjs) and risky-code checks (security) |
| `npm run audit` | Looks for known problems in the libraries. Fails on high or critical findings, except those on the allow list, and shows the rest |
| `npm test` | Unit tests with Vitest, with a coverage report |
| `npm run test:e2e` | End-to-end tests with Playwright, in desktop Chromium, against a running web app. Needs `BASE_URL`, such as `BASE_URL=http://localhost:<port> npm run test:e2e`, and Chromium installed once with `npx playwright install chromium`. It never starts a server |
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

## Pipeline
A plain local script in this repo, `pipeline.sh`. Run it by hand from the root of this repo:

```sh
./pipeline.sh
```

Its script conventions are in [SCRIPTS.md](SCRIPTS.md).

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
| 1. Quick checks | `npm run format:check`, `npm run typecheck`, `npm run lint`, `npm run audit` | A badly formatted file, a type error, a lint or code analysis error, or a high or critical security finding. Lint warnings and lower security findings are only shown |
| 2. Unit tests | `npm test` | A failing test. Coverage is shown but never stops the run |
| 3. Build | For a new commit with no uncommitted changes: `docker build --provenance=false -t calendar-notes-web:build .`, then a Trivy scan of the image. A passing image gets the next version, is pushed to the registry, and its commit is tagged. The version is then sent to `calendar-notes-manifest` as a test version | A failing image build, a high or critical security finding in the image, a failing push, a version that the registry already has, or a test version that can't be sent. Lower findings are only shown |

Stage 3 runs only on the main branch, and needs Docker, [Trivy](https://trivy.dev), a local image registry at `localhost:5001` and the `calendar-notes-manifest` repo. A run on any other branch ends after the unit tests. The first scan downloads Trivy's list of known problems, so it takes longer.

The build names the image `calendar-notes-web:build`. After a passing scan, the script gives it the next version (see Image), pushes it as `localhost:5001/calendar-notes-web:<version>`, and tags the commit `v<version>`. After the test version is sent, it removes the local `localhost:5001/calendar-notes-web:<version>` name, and the previous build's image when this build made a new one, so only `calendar-notes-web:build` stays on the machine. A run that fails after the build removes `calendar-notes-web:build` too, so that name only ever belongs to a build that was sent on. The script skips the whole stage (the build, the scan, the version, the push, the tag and the test version) when the branch isn't `main`, when the folder has uncommitted changes, or when the commit already has a version. A skip prints one `SKIPPED: Stage 3: build.` line with the reason, and the run still passes.

### Test version
The last step of stage 3 offers the new version to the deploy side. It makes a branch named `test/web-<version>` in `calendar-notes-manifest`, from that repo's main branch, with one commit that sets `newTag` in `base/kustomization.yaml` to the new version. Every stack in `calendar-notes-manifest` runs the version pinned there.

The commit's message has a second part, the image line, which `calendar-notes-manifest`'s image cleanup reads. Docker's build cache gives a commit that leaves the built web image unchanged, such as a change to the end-to-end tests only or an exact undo of a web image change, the same image as an earlier version, and two versions then share one image in the registry. The image is built without the build record (provenance) that Docker attaches by default, because the record holds the build time and would give every build its own fingerprint. So before the push, the script asks the registry whether it already holds the image, by its local image ID:

- `Image: <digest>`: a new image, with its registry fingerprint. If its tests fail, image cleanup removes it by that fingerprint.
- `Image already in the registry`: an earlier version has the same image. Image cleanup keeps it, because removing it would remove that version too.

If the registry can't answer, the run fails before the push.

- The script looks for `calendar-notes-manifest` in the folder next to this repo. Set `MANIFEST_REPO` to use another folder. A run started by a hook takes it from this copy's own git config when it is not already set, so set it once with `git config pipeline.manifestRepo <manifest-dir>`. It stays in `.git/config`, which is never committed.
- The branch is made in the `calendar-notes-manifest` folder itself, which is switched to it. So the test version is refused while that folder has uncommitted changes.
- The commit starts `calendar-notes-manifest`'s own pipeline through its git hooks, and this run waits for it and shows its output. That run moves `calendar-notes-manifest`'s main branch when the tests pass, and then deletes the test branch. This script changes neither that main branch nor the promoted desired state.
- If the test version can't be sent, the run fails, no branch is left behind, and the `calendar-notes-manifest` folder goes back to the branch it was on. The image stays in the registry and its version is not reused, so a new test version needs a new commit.

List the test versions that have not passed:

```sh
git -C <manifest-dir> branch --list 'test/*'
```

The script prints each stage's result and time, and exits with a non-zero code when a stage fails.

## Image
The web repo is packaged as an image: a `Dockerfile` builds it, and nginx serves it on port 80. Needs Docker and a local image registry at `localhost:5001`.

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
