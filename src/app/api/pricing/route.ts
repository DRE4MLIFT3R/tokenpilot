import { connection } from "next/server";

export async function GET() {
  // Avoid prerendering an empty snapshot when credentials are supplied only at runtime.
  await connection();
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  const fallback = (reason: string) =>
    Response.json(
      { rates: {}, reason },
      { headers: { "Cache-Control": "no-store" } },
    );
  if (!url || !key) return fallback("Database not configured");
  try {
    const result = await fetch(
      url +
        "/rest/v1/tokenpilot_price_snapshots?select=rates,fetched_at&order=id.desc&limit=33",
      {
        headers: { apikey: key },
        cache: "no-store",
        signal: AbortSignal.timeout(4500),
      },
    );
    if (!result.ok) return fallback("Database HTTP " + result.status);
    const [snapshot, ...history] = await result.json();
    if (!snapshot) return fallback("Awaiting first sync");
    return Response.json(
      { ...snapshot, history },
      {
        headers: { "Cache-Control": "public, max-age=60, s-maxage=300" },
      },
    );
  } catch {
    return fallback("Pricing temporarily unavailable");
  }
}
