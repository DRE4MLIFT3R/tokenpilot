import { z } from "zod";
import { MODELS, PRICING_DATE } from "../data/models";
import type { ModelPrice } from "../types/model";

const price = z.number().positive().finite();
const rate = z.object({
  inputPrice: price, outputPrice: price,
  cacheReadPrice: price.optional(), cacheWritePrice: price.optional(),
  syncedAt: z.string().datetime(),
});
export function readPrices(data: unknown) {
  const result = z.object({ rates: z.record(z.string(), z.unknown()) }).safeParse(data);
  const dates: string[] = [];
  const models: ModelPrice[] = MODELS.map(model => {
    if (!result.success || model.provider === "deepseek") return model;
    const row = rate.safeParse(result.data.rates[model.id]);
    if (!row.success) return model;
    const { syncedAt, ...prices } = row.data;
    if ((model.cacheReadPrice !== undefined && prices.cacheReadPrice === undefined) ||
        (model.cacheWritePrice !== undefined && prices.cacheWritePrice === undefined) ||
        (prices.cacheReadPrice ?? 0) > prices.inputPrice) return model;
    dates.push(syncedAt);
    return { ...model, ...prices, checkedAt: syncedAt.slice(0,10),
      sourceUrl: "https://models.dev/api.json" };
  });
  const oldest = dates.sort()[0];
  const status = oldest
    ? "Models.dev · " + dates.length + "/" + models.length +
      " synced · oldest rate " + new Date(oldest).toLocaleString() +
      (Date.now() - Date.parse(oldest) > 36 * 3600000 ? " · stale" : "") +
      " · remaining models use catalog rates, including DeepSeek peak pricing."
    : "Using bundled prices dated " + PRICING_DATE + ".";
  return { models, status };
}

export async function loadPrices() {
  try {
    const response = await fetch("/api/pricing", { signal: AbortSignal.timeout(6500) });
    if (response.ok) return readPrices(await response.json());
  } catch {
    // A network failure must not block a manual calculation.
  }
  return readPrices(null);
}
