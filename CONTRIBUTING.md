# Contributing to Moldra

Thank you for your interest in contributing to **Moldra**.

## Requirements

- Node.js 24+ (tested on `v24.22.3`)
- npm 11+
- Playwright Chromium (`npx playwright install --with-deps chromium`)

## Local setup

```bash
git clone https://github.com/edsoncantuaria/moldra.git
cd moldra
npm ci
npm run db:migrate:local
npm run seed
npm run dev
```

Open `http://127.0.0.1:8787`.

## Standard commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Cloudflare Worker + local D1 on port 8787 |
| `npm run lint` | Run ESLint across `src`, `test`, and `scripts` |
| `npm run format:check` | Check Prettier formatting |
| `npm run typecheck` | Run `tsc --noEmit` in strict mode |
| `npm run test` | Run Vitest unit tests |
| `npm run test:e2e` | Run Playwright end-to-end suite against local Worker + D1 |
| `npm run build` | Validate Worker bundle with `wrangler deploy --dry-run` |
| `npm run screenshots` | Regenerate deterministic screenshots in `docs/screenshots/` |
| `npm run check` | Run all CI gates in sequence |

## Code guidelines

- Keep production files under 300 lines with single responsibility.
- No `any`, no `@ts-ignore`, no `console.log` in production code.
- Never commit secrets, `.env`, `.dev.vars`, or live payment keys.
- Every validation rule must run on the server and include unit or E2E coverage.
