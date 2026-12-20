import { connection } from "next/server";
import { fetchPricingSnapshot } from "../../../lib/pricing-snapshot";

export async function GET() {
  await connection();
  const { payload, cacheControl } = await fetchPricingSnapshot();
  return Response.json(payload, { headers: { "Cache-Control": cacheControl } });
}
