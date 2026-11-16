# reminder-web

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
| `npm run audit` | Looks for known problems in the libraries. Fails on high or critical findings and shows the rest |
| `npm test` | Unit tests with Vitest, with a coverage report |
| `npm run build` | Builds the site into `dist/` |

## Pipeline
A plain local script in this repo, `pipeline.sh`. Run it by hand from the root of this repo:

```sh
./pipeline.sh
```

Stages run fastest first, and a failing stage stops the run.

| Stage | What runs | What stops the run |
|---|---|---|
| 1. Quick checks | `npm run format:check`, `npm run typecheck`, `npm run lint`, `npm run audit` | A badly formatted file, a type error, a lint or code analysis error, or a high or critical security finding. Lint warnings and lower security findings are only shown |
| 2. Unit tests | `npm test` | A failing test. Coverage is shown but never stops the run |
| 3. Build | `docker build -t reminder-web:build .`, then a Trivy scan of the image | A failing image build, or a high or critical security finding in the image. Lower findings are only shown |

Stage 3 runs only on the main branch, and needs Docker and [Trivy](https://trivy.dev). A run on any other branch ends after the unit tests. The build names the image `reminder-web:build`, with no version, and pushes nothing. The first scan downloads Trivy's list of known problems, so it takes longer.

The script prints each stage's result and time, and exits with a non-zero code when a stage fails.

## Image
The site is packaged as an image: a `Dockerfile` builds it, and nginx serves it on port 80. Needs Docker and a local image registry at `localhost:5001`.

The image version is the `version` in `package.json`. A version is never reused, so raise it before building a new image.

Run these from the root of this repo, with `<version>` replaced by that version.

Build the image:
```sh
docker build -t localhost:5001/reminder-web:<version> .
```

Push it to the registry:
```sh
docker push localhost:5001/reminder-web:<version>
```

Check that the registry has it:
```sh
curl -s http://localhost:5001/v2/reminder-web/tags/list
```
