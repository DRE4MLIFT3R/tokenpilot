# TokenPilot — LLM Cost Optimizer

TokenPilot helps developers and founders estimate LLM workload costs and compare deterministic savings opportunities across model switching, prompt caching, batch processing and routing. Its plain-English intake turns everyday descriptions into editable workload drafts, while the cost engine remains deterministic.

## Product screenshots

### Conversational intake and follow-up
![TokenPilot asks a plain-English clarification](docs/screenshots/intake-clarification.webp)

### Single workload draft
![TokenPilot generated a reviewable workload draft](docs/screenshots/single-workload-draft.webp)

### Multiple workload extraction
![TokenPilot separates classification workload](docs/screenshots/multi-workload-classification.webp)

![TokenPilot creates a separate summarization workload](docs/screenshots/multi-workload-summarization.webp)

### Source-volume-aware summarization
![TokenPilot estimates input for aggregated nightly summary](docs/screenshots/source-volume-summary-estimate.webp)

**Demo video:** Not recorded yet. Add the final walkthrough URL here before submission.

**Deployed URL:** Not deployed/verified in this cleanup. Add the public URL after deployment.

## Quick start

Use Node.js 24 and the committed lockfile.

```powershell
npm ci
Copy-Item .env.example .env.local
```

Fill `.env.local` with your own private values. At minimum, Gemini intake requires:
- `GEMINI_API_KEY`
- `AI_FREE_ONLY=true`
- `AI_MAX_REQUEST_MICROUSD`
- `AI_IP_HASH_SECRET`
- `SUPABASE_URL`
- `SUPABASE_SECRET_KEY`

`SUPABASE_PUBLISHABLE_KEY` is used by pricing snapshot reads. Never commit `.env.local`, publish secret values, or prefix the Gemini key with `NEXT_PUBLIC_`.

Apply the Supabase migrations in order if they are not already installed:

1. `supabase/migrations/001_ai_security.sql`
2. `supabase/migrations/002_public_reports.sql`

Then run:

```powershell
npm run dev
```

Open http://localhost:3000. The manual form and example previews work independently of a live Gemini request. Cloud intake uses Gemini server-side and requires the private environment configuration above.

## How it works

1. Describe one or more AI use cases in normal language.
2. TokenPilot asks a short non-technical follow-up only when a material detail is missing.
3. Gemini returns structured JSON with explicit assumptions and inferred fields.
4. Zod validates the response before it appears as a draft.
5. Review and edit the draft. Nothing is sent to the calculator until you apply it.
6. Deterministic TypeScript engines calculate current spend and optimization scenarios.
7. Optionally create a public report URL from the server-calculated result.

See [ARCHITECTURE.md](ARCHITECTURE.md), [PROMPTS.md](PROMPTS.md), [GEMINI_SETUP.md](GEMINI_SETUP.md) and [REPORT_SHARING.md](REPORT_SHARING.md).

## Decisions and trade-offs

1. **LLM only for language understanding:** Gemini structures free-text descriptions; TypeScript calculates prices and savings. This avoids allowing model-generated arithmetic to determine financial results.
2. **Review before calculation:** extracted workloads are drafts with editable inferred fields. This adds a user action but prevents silent AI changes from reaching the calculator.
3. **Conservative estimates:** missing usage is either clarified or visibly estimated. Website visits are not silently equated to AI requests, and stated current usage is not increased for future growth.
4. **Fail-closed abuse guard:** cloud intake requires trusted configuration, request reservations, per-IP limits and a global daily budget. Manual workload entry remains usable if AI or Supabase safety checks fail.
5. **Public reports are projections:** the server recalculates and stores a limited snapshot without identity fields or raw prompt text. Anyone with the URL can still see workload volumes, so users should not share confidential data.

## Verification

Run the automated checks:

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

The suite mocks Gemini and Supabase boundaries; no live API key is needed for unit tests. The cleanup environment did not have an npm dependency cache, so the automated suite and production build were not run during packaging. The project owner has locally confirmed `npx tsc --noEmit` succeeds after removing duplicate extracted patch folders; run the full commands above again before pushing.

See [TESTS.md](TESTS.md) for test coverage and [SUBMISSION_GAPS.md](SUBMISSION_GAPS.md) for evidence still required by the assignment.

## Pricing and quality caveats

The model catalogue in `src/data/models.ts` records price sources and a code check date of 2026-12-18. Revalidate provider prices before a public submission. Model quality tiers are heuristics, not universal benchmark rankings; see [MODEL_TIERS.md](MODEL_TIERS.md) and [PRICING_SOURCES.md](PRICING_SOURCES.md).

All cost and savings outputs are planning estimates. Verify actual provider usage, context limits, batch eligibility, cache pricing and model quality before making a migration decision.

## Public report links

Run `supabase/migrations/002_public_reports.sql` once in the Supabase SQL Editor to enable sharing. The server recalculates prices before saving a public snapshot. Reports expire after 30 days; per-visitor and global daily write limits apply. Email addresses, company names and raw prompts are not included in the public snapshot. See [REPORT_SHARING.md](REPORT_SHARING.md).

## Repository hygiene

- `.env.local`, provider credentials and Supabase secrets are local-only.
- `.git`, `node_modules`, `.next`, local backups and extracted update bundles are excluded from the clean source ZIP.
- The project lockfile is retained; use `npm ci` rather than `npm install` for reproducible installs.
