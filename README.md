# TokenPilot — LLM Cost Optimizer

Compare estimated model costs and potential savings from model switching, prompt caching, batch processing, and request routing.

## Start the project

Use Node.js 24 and the existing package lockfile.

```powershell
npm ci
npm run dev
```

Open http://localhost:3000. The manual form and the two example previews do not require an AI account. The examples are fixed, illustrative workload data, not live AI analysis.

1. Preview a single or multiple workloads.
2. Review the model, volumes, quality and assumptions.
3. Edit the draft if needed, then explicitly replace the saved workloads.
4. Select **Calculate savings** to evaluate the workloads independently using the pricing engines.

The uploaded project's existing cloud handler and security configuration are retained unchanged. This revision does not activate, configure or verify a live AI provider.

## Verification

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

Type checking generates Next.js route definitions, so it also works in a fresh source checkout. Tests cover the pricing and optimization engines, historical rate protection, workload validation, and offline mock intake behavior. No provider keys or live AI requests are required for tests.

## Architecture

- `src/lib`: deterministic workload, cost, optimization, routing, recommendation, price review and report engines.
- `src/lib/ai`: workload intake contracts, example fixtures and the existing extraction code.
- `src/components`: manual configuration, example preview, recommendation and report components.
- `src/app/api/pricing`: retrieves recent pricing snapshots with fallback behavior.
- `scripts/pricing-sync.mjs`, `.github/workflows/pricing-sync.yml` and `supabase/`: existing pricing sync and database setup.
- `tests/`: regression tests and offline mock tests.

All savings are estimates. Model quality classifications are heuristic. Verify actual rates, supported features and workload quality before making a migration decision.

## Secret handling

Credentials belong in private server configuration. Never commit `.env.local`, Supabase privileged keys, or AI keys. This source archive deliberately excludes credentials, Git history, dependencies and generated build files.

## Public report links

After calculating, select **Create public link** to publish an immutable estimate with a rich social preview. The server recalculates the planning prices before saving. Public snapshots contain workload settings and calculated results, not identity fields or raw prompt descriptions.

Run `supabase/migrations/002_public_reports.sql` once in the existing Supabase SQL Editor to enable sharing. The existing server-side Supabase and IP hashing variables are reused. On the deployed site, set `SITE_URL` to its canonical HTTPS origin when not using the automatically detected Vercel production URL. Never put privileged keys in public environment variables.

Links expire after 30 days. Report writes are limited to 10 per hashed visitor and 100 overall per UTC day. Limits, storage failures and missing configuration do not prevent local cost calculation. Sharing makes workload volumes public to anyone with the URL; don't publish confidential workload data. See `REPORT_SHARING.md` for details.
