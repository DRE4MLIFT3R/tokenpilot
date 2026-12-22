# Cleanup report

## Removed

- Five unused starter SVG assets from `public/` (`file.svg`, `globe.svg`,
  `next.svg`, `vercel.svg`, `window.svg`). A source search found no references.
- Unused direct `recharts` dependency (no source import was present).
- Unused direct `@vitest/coverage-v8` development dependency (no coverage
  script or import was configured).
- No application source modules, workload components, model data, cost engines,
  security code, Supabase migrations, pricing sync scripts or automated tests
  were removed as "unused".

## Added or improved

- Added architecture, model-tier, pricing-source, test inventory and honest
  assignment-gap documentation.
- Added a safe `.env.example`; actual `.env.local` values are not included.
- Added a CI workflow for lint, type-check, unit tests and production build.
- Added prompt regression tests for exact current usage, visitor-vs-AI usage,
  source-volume-aware summaries, conservative cache/batch defaults, task
  separation and the deterministic calculation boundary.
- Corrected the intake engine's invalid-input message to reflect the schema's
  actual 8,000-character limit.
- Added real UI screenshots under `docs/screenshots/`.
- Added local update/backup folders to `.gitignore`.

## Excluded from the clean source ZIP

- `.git` history and remotes (preserve your existing local `.git` when syncing).
- `.env.local` and all private credentials.
- `node_modules/`, `.next/`, build output and TypeScript caches.
- `.tokenpilot-backups/`, Gemini patch folders and extracted archive bundles.

## Validation status

- The project owner has confirmed `npx tsc --noEmit` succeeds locally after
  moving extracted update folders outside the repository.
- The cleanup environment could not run `npm ci` because the npm registry
  metadata was not in its offline cache. Therefore lint, Vitest and production
  build were not executed during this cleanup.
- A GitHub Actions workflow is included; it must run green after the cleaned
  files are pushed.
