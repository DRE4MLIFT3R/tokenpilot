# Public report sharing

## Setup

1. Apply the included source patch to the verified TokenPilot checkout.
2. Execute `supabase/migrations/002_public_reports.sql` in the project's Supabase SQL Editor. It creates two new tables and a service-only RPC. It does not delete or modify the existing pricing or AI tables.
3. Keep the existing private server configuration: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, and `AI_IP_HASH_SECRET`. Do not share their values. The hashing secret is already used for abuse protection; report hashes are separated by a purpose prefix.
4. Run `npm run dev`. For deployed social metadata, use the Vercel production URL or set `SITE_URL` to your canonical origin.

## Flow

- The calculator shows the local result before offering an explicit public link action.
- The route validates content type, origin, payload size (24,000 bytes), and the existing workload schema. No free-text prompts, email addresses, company names, or client-supplied costs are accepted.
- The server reads its pricing snapshot, recalculates using the existing deterministic engines, and stores a limited, versioned public projection. Prices can differ from those displayed if the feed changed between calculation and sharing; the saved amount is displayed explicitly.
- A UUID identifies the snapshot. The report page and dynamic PNG endpoint read only that unexpired report through a restricted server-side database connection. No API keys go to the client. The social card uses estimated annual savings.
- The page sends noindex/nofollow metadata. This discourages indexing, but does not make the page private. Anyone with the link can see the usage volumes. There is no email capture in this revision.
- The link remains valid for 30 days; expired records are excluded from reads and are removed during new writes. Social platforms may retain previews in their own caches after a link expires.
- A transactional PostgreSQL advisory lock serializes writes for a per-visitor cap of 10 and overall cap of 100 created reports per UTC day. Only the daily quota table holds purpose-separated IP hashes, with old counters removed during new writes. These limits bound storage writes, not every incoming HTTP request; production may also need firewall/rate limiting.
- The API returns a clear error on storage failure, missing trusted client identification or quota exhaustion. The existing local calculator remains usable. This endpoint never calls an LLM.

## Verification

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

In the browser, enter a manual workload, calculate, create a public link and open it in a separate tab. Then inspect the Open Graph image URL and Twitter metadata. Links using localhost cannot be accessed by other users until the app is deployed.

The SQL migration was tested in a local PostgreSQL-compatible engine with representative Supabase roles. The hosted Supabase migration and a deployed social-network link preview still need verification in your actual environment.
