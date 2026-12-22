# Gemini setup and live intake check

## Local environment

1. Install Node.js 24.
2. Copy `.env.example` to `.env.local`.
3. Fill in the private values locally:
   - `GEMINI_API_KEY`: Gemini API key (server only).
   - `AI_FREE_ONLY=true`: explicitly enables cloud intake.
   - `AI_MAX_REQUEST_MICROUSD=10000`: request reservation ceiling in
     micro-USD; 10,000 micro-USD is USD 0.01.
   - `AI_IP_HASH_SECRET`: random secret of at least 32 characters.
   - `SUPABASE_URL` and `SUPABASE_SECRET_KEY`: required for the security
     reservation RPC. `SUPABASE_PUBLISHABLE_KEY` is used for pricing
     snapshot reads.
4. In Supabase, apply `supabase/migrations/001_ai_security.sql` if it has not
   already been applied.
5. Start the app with `npm run dev`.

Do not send API keys in chat, commit `.env.local`, or add a `NEXT_PUBLIC_`
prefix to the Gemini key. Keep any existing working Supabase settings; do not
replace them with the placeholders in `.env.example`.

## Provider details

The intake endpoint uses `gemini-3.5-flash-lite` through the server-side
Gemini `generateContent` API and requests JSON output. The response is checked
against the TokenPilot Zod schemas. The model is configured in
`src/lib/ai/cloud-handler.ts`.

## Live smoke test

1. Open `http://localhost:3000`.
2. Describe an AI use case in normal language (do not supply token counts).
3. Verify that the assistant either asks one short non-technical clarification
   or produces a reviewable workload draft.
4. Check that inferred values have a visible explanation.
5. Apply the draft only after review; the cost engine then runs locally.
6. If Gemini fails, verify the manual form remains usable and the original
   description stays visible.
7. To diagnose a provider failure, inspect the server terminal for a
   `[TokenPilot Gemini]` status/code log. Never log or share the API key or
   full prompt body.

## Safety controls

The server uses a fixed request reservation, 20-second timeout, bounded input
and response bodies, per-IP limits and a Supabase global daily AI budget of
USD 5. The Supabase service key and IP hash secret must remain private.
The SQL migration defines the authoritative rate/budget guard. A failing or
unconfigured guard deliberately fails closed; manual intake stays available.

## Troubleshooting

- `Gemini analysis is not configured`: check `GEMINI_API_KEY`,
  `AI_FREE_ONLY=true`, and `AI_MAX_REQUEST_MICROUSD`.
- `Usage checks unavailable`: check `SUPABASE_URL`, `SUPABASE_SECRET_KEY`,
  `AI_IP_HASH_SECRET`, and whether the migration has been applied.
- Provider HTTP errors: check the safe status/provider-code line in the server
  terminal. Do not paste secrets into issue reports.
- Quota or rate limit: wait for the configured limit window or use the manual
  form; do not bypass the budget guard.
