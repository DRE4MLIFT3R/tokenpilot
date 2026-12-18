import { z } from "zod";
import type { ModelPrice } from "../types/model";

const price = z.number().positive().finite();
export const quoteSchema = z.object({
  inputPrice: price,
  outputPrice: price,
  cacheReadPrice: price.optional(),
  cacheWritePrice: price.optional(),
  syncedAt: z.string().datetime(),
});
type Quote = z.infer<typeof quoteSchema>;
const fields = [
  "inputPrice",
  "outputPrice",
  "cacheReadPrice",
  "cacheWritePrice",
] as const;
const day = 86400000;
export type ReviewedModel = ModelPrice & {
  discountCheck?: {
    quote: Quote;
    fields: string[];
    reference: string;
  };
};
export function validQuote(m: ModelPrice, q: Quote) {
  return (
    fields.every((k) => m[k] === undefined || q[k] !== undefined) &&
    (q.cacheReadPrice ?? 0) <= q.inputPrice
  );
}
export function historyFor(data: unknown) {
  const result = z
    .object({ history: z.array(z.unknown()).max(32) })
    .safeParse(data);
  return result.success ? result.data.history : [];
}
// A rate seen on two separate UTC days is stronger evidence than a single spike.
// Never infer a promotion end date or allow older rates to erase a price increase.
export function reviewPrice(
  base: ModelPrice,
  live: ModelPrice,
  quote: Quote,
  history: unknown[],
  now: number,
): ReviewedModel {
  if (base.provider === "deepseek") return live;
  const daily = new Map<string, Quote>();
  const latest = Date.parse(quote.syncedAt);
  for (const entry of history) {
    const record = z
      .object({ rates: z.record(z.string(), z.unknown()) })
      .safeParse(entry);
    if (!record.success) continue;
    const parsed = quoteSchema.safeParse(record.data.rates[base.id]);
    if (!parsed.success || !validQuote(base, parsed.data)) continue;
    const q = parsed.data,
      t = Date.parse(q.syncedAt);
    if (!Number.isFinite(t) || t >= latest || t < now - 30 * day) continue;
    const date = q.syncedAt.slice(0, 10);
    const existing = daily.get(date);
    if (!existing || Date.parse(existing.syncedAt) < t) daily.set(date, q);
  }
  const prior = [...daily.values()].sort(
    (a, b) => Date.parse(b.syncedAt) - Date.parse(a.syncedAt),
  );
  const model: ReviewedModel = { ...live };
  const lower: string[] = [];
  let historical = false;
  for (const k of fields) {
    const current = quote[k],
      catalog = base[k];
    if (current === undefined || catalog === undefined) continue;
    let ref = catalog;
    const counts = new Map<number, number>();
    for (const row of prior) {
      const p = row[k];
      if (p === undefined || p <= current || p > current * 2) continue;
      counts.set(p, (counts.get(p) ?? 0) + 1);
      if (counts.get(p) === 2) {
        ref = Math.max(ref, p);
        break;
      }
    }
    if (current < ref) {
      model[k] = ref;
      lower.push(k);
      if (ref > catalog) historical = true;
    }
  }
  if (!lower.length) return live;
  model.discountCheck = {
    quote,
    fields: lower,
    reference: historical ? "Catalog and recent history" : "Catalog",
  };
  model.notes = "Planning rates exclude unconfirmed reductions.";
  return model;
}
export function quotedCatalog(models: ReviewedModel[]) {
  return models.map((m) => {
    if (!m.discountCheck) return m;
    const { quote: q } = m.discountCheck;
    return {
      ...m,
      discountCheck: undefined,
      inputPrice: q.inputPrice,
      outputPrice: q.outputPrice,
      cacheReadPrice: q.cacheReadPrice,
      cacheWritePrice: q.cacheWritePrice,
    };
  });
}
export function mixPrices(
  models: ReviewedModel[],
  days: number,
  period: number,
) {
  if (
    !Number.isInteger(period) ||
    period <= 0 ||
    !Number.isInteger(days) ||
    days < 0 ||
    days > period
  )
    throw Error("Invalid duration");
  return models.map((m) => {
    if (!m.discountCheck) return m;
    const plan = { ...m, discountCheck: undefined };
    for (const k of fields) {
      const normal = m[k],
        low = m.discountCheck.quote[k];
      if (normal !== undefined && low !== undefined)
        plan[k] = normal + (low - normal) * (days / period);
    }
    return plan;
  });
}
