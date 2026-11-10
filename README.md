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
