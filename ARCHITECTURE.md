# Architecture

## System overview

```mermaid
flowchart TD
  A[Visitor describes AI usage in plain English] --> B[Next.js intake panel]
  B --> C[POST /api/intake]
  C --> D[Input limits and client IP validation]
  D --> E[Supabase request reservation and daily budget guard]
  E --> F[Gemini 3.5 Flash-Lite]
  F --> G[JSON response]
  G --> H[Zod + workload schema validation]
  H --> I[Review draft with inferred fields and assumptions]
  I -->|User applies draft| J[Existing workload form]
  J --> K[Deterministic cost and optimization engines]
  K --> L[Results and recommendations]
  L --> M[Optional public report URL]
  M --> N[Restricted Supabase report storage]
```

## Data flow

1. The visitor describes one or more AI use cases in everyday language.
2. The browser sends the conversation transcript to the same-origin intake API.
3. The server checks content type, input length, request origin/IP and existing
   usage reservation. The Gemini key stays server-side.
4. Gemini is prompted to return structured JSON using the supported model
   catalogue from `src/data/models.ts`.
5. Zod validates the JSON against `intakeResponseSchema` and
   `workloadLineSchema`. Invalid responses fail safely to the manual form.
6. The UI presents editable workload cards, inferred-field labels, assumptions
   and any short clarification question. No cost calculation occurs until the
   user applies the draft.
7. The existing TypeScript engines calculate costs, model alternatives,
   caching, batch, routing and report summaries deterministically.
8. Public sharing recalculates server-side and stores a limited public
   projection. Identity fields and raw prompt text are not included.

## Stack decisions

- **Next.js App Router + React + TypeScript:** a single codebase for the
  interactive calculator, API routes and public report pages.
- **Zod:** validates user workloads and model-generated JSON at runtime.
- **Supabase/Postgres:** stores rate-limit/budget reservations, pricing
  snapshots and public report projections.
- **Gemini API:** used only to translate natural language into structured
  workload drafts. Pricing and optimization are not delegated to an LLM.
- **Vitest:** offline unit and regression tests for deterministic engines,
  validation, security guards and mocked provider responses.

## LLM cost and latency controls

- Server-only `GEMINI_API_KEY`; no client-side key exposure.
- Request input and provider response size limits.
- A 20-second intake timeout.
- A request reservation before calling Gemini.
- Per-IP request limits and a global daily spend cap enforced by the Supabase
  migration. The SQL guard is authoritative; a browser-side limit is not.
- Schema validation and manual fallback on provider, timeout or parsing errors.
- One clarification question per conversational turn; no open-ended agent loop.

The database migration sets a USD 5 global daily AI budget. Keep the Supabase
service key and IP-hash secret private. See `GEMINI_SETUP.md` and the migration
under `supabase/migrations/001_ai_security.sql`.

## Scaling toward 10,000 reports/day

- Move intake and public-report APIs behind a managed rate-limiting gateway
  and queue bursts.
- Add request IDs, latency/error metrics and provider usage telemetry without
  logging prompts or credentials.
- Cache immutable pricing snapshots and avoid synchronous pricing refreshes
  on user requests.
- Partition/expire report and quota data, and use database indexes verified
  against actual query plans.
- Add load tests for the database RPCs and report read/write paths before
  increasing quotas. Do not increase the $5/day AI cap without explicit
  budget controls and monitoring.
