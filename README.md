# reminder-web

The React app, served by nginx. It owns the seed data.

## Pipeline 
A plain local script in this repo. It runs quick checks, unit tests and the image build.

## Getting started
Needs Node 24 or later.

```
npm install
npm run dev
```

## Checks
| Command | What it does |
|---|---|
| `npm run typecheck` | Type check with TypeScript |
| `npm run lint` | Lint, plus code analysis (sonarjs) and risky-code checks (security) |
| `npm run audit` | Looks for known problems in the libraries. Fails on high or critical findings and shows the rest |
| `npm test` | Unit tests with Vitest, with a coverage report |
| `npm run build` | Builds the site into `dist/` |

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
