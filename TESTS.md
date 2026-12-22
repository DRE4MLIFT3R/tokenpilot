# Automated tests

Run all automated tests with:

```powershell
npm test
```

Run lint and type-check separately:

```powershell
npm run lint
npm run typecheck
```

The current suite contains the following test files:

| Test file | Coverage |
|---|---|
| `tests/ai-guard.test.ts` | IP hashing, configuration failures, per-IP/global budget reservations and fail-closed behavior |
| `tests/ai-intake.test.ts` | Valid/invalid AI JSON, multiple workloads, inferred fields, clarifying questions, provider errors and timeout fallback |
| `tests/client-ip.test.ts` | Local development and trusted Vercel client-IP parsing |
| `tests/cloud-handler.test.ts` | Gemini request construction, configuration, quotas, invalid input and manual fallback |
| `tests/cost-engine.test.ts` | Input/output cost arithmetic and invalid values |
| `tests/engine-regression.test.ts` | Historical pricing, peak windows, numeric boundaries and pricing regressions |
| `tests/intake-prompts.test.ts` | Current-usage preservation, traffic-vs-AI distinction, aggregate batch summaries, conservative assumptions and LLM/deterministic boundary |
| `tests/live-pricing.test.ts` | Live snapshot use, invalid/stale fallback and source catalogue immutability |
| `tests/optimization-engine.test.ts` | Caching, batching, total savings and double-counting protection |
| `tests/price-review.test.ts` | Planning prices, historical comparison, rate changes and stale-price handling |
| `tests/pricing-route.test.ts` | Pricing API fallback and historical snapshot response |
| `tests/public-report.test.ts` | Public projection validation, redaction and bounds |
| `tests/recommendation-engine.test.ts` | Top recommendations, quality requirements, sorting and source metadata |
| `tests/report-engine.test.ts` | Aggregation, recommendations and savings attribution without double-counting |
| `tests/report-sharing.test.ts` | Same-origin enforcement, payload limits, report quotas and safe failures |
| `tests/report-store.test.ts` | Restricted report storage/read RPCs and malformed/expired report handling |
| `tests/routing-engine.test.ts` | Eligible request routing and interaction with other savings levers |
| `tests/workload-review.test.ts` | Draft review, invalid field detection, provider/model match and workload bounds |

Tests mock the AI provider and Supabase network boundaries; a real Gemini key
is not required to run the unit suite. A live Gemini smoke test is documented
in `GEMINI_SETUP.md`.

The repository currently includes 17 original test files; this cleanup adds
`tests/intake-prompts.test.ts` as an additional prompt regression suite. A
successful local run is still required before submission. The packaging
environment for this cleanup does not have the npm dependency cache available,
so the full Vitest suite has not been executed here.
