import { z } from "zod";
import { MODELS, PRICING_DATE } from "../data/models";

import { windowFactor } from "./pricing-policy";

import {
  quoteSchema as rate,
  historyFor,
  reviewPrice,
  type ReviewedModel,
} from "./price-review";
const envelope = z.object({ rates: z.record(z.string(), z.unknown()) });
const HOUR = 3600000;

export function readPrices(data: unknown, now = Date.now()) {
  const result = envelope.safeParse(data);
  const dates: number[] = [];
  const fallbackIds: string[] = [];
  const staleIds: string[] = [];
  const changedIds: string[] = [];
  const unknownWindows: string[] = [];
  const history = historyFor(data);
  const models: ReviewedModel[] = MODELS.map((model) => {
    const fallback = () => {
      fallbackIds.push(model.id);
      return model;
    };
    if (!result.success) return fallback();
    const row = rate.safeParse(result.data.rates[model.id]);
    if (!row.success) return fallback();
    const { syncedAt, ...prices } = row.data;
    const time = Date.parse(syncedAt);
    if (
      !Number.isFinite(time) ||
      time > now + 5 * 60000 ||
      (model.cacheReadPrice !== undefined &&
        prices.cacheReadPrice === undefined) ||
      (model.cacheWritePrice !== undefined &&
        prices.cacheWritePrice === undefined) ||
      (prices.cacheReadPrice ?? 0) > prices.inputPrice
    )
      return fallback();
    if (model.provider === "deepseek" && !windowFactor(model.id, prices)) {
      unknownWindows.push(model.name);
      return fallback();
    }
    if (now - time > 36 * HOUR) staleIds.push(model.id);
    if (
      model.provider !== "deepseek" &&
      (prices.inputPrice !== model.inputPrice ||
        prices.outputPrice !== model.outputPrice)
    )
      changedIds.push(model.id);
    dates.push(time);
    const factor = windowFactor(model.id, prices);
    return reviewPrice(
      model,
      {
        ...model,
        ...prices,
        checkedAt: syncedAt.slice(0, 10),
        ...(factor
          ? { notes: factor === 1 ? "Off-peak pricing" : "Peak pricing" }
          : {}),
        sourceUrl: "https://models.dev/api.json",
      },
      row.data,
      history,
      now,
    );
  });
  const reviewedIds = models.filter((m) => m.discountCheck).map((m) => m.id);
  const status = dates.length
    ? [
        "Models.dev",
        `${dates.length}/${models.length} synced`,
        "oldest rate " + new Date(Math.min(...dates)).toLocaleString(),
        staleIds.length ? `${staleIds.length} stale` : "",
        fallbackIds.length
          ? `${fallbackIds.length} using catalog fallback rates`
          : "",
        unknownWindows.length
          ? "Unrecognized rate window for " + unknownWindows.join(", ")
          : "",
        reviewedIds.length
          ? "Planning rates exclude unconfirmed drops for " +
            reviewedIds.join(", ")
          : changedIds.length
            ? "Rates differ from catalog. Annual totals assume unchanged prices."
            : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : "Using bundled prices dated " + PRICING_DATE + ".";
  return {
    models,
    reviewedIds,
    status,
    fallbackIds,
    staleIds,
    changedIds,
    unknownWindows,
  };
}

export async function loadPrices() {
  try {
    const response = await fetch("/api/pricing", {
      signal: AbortSignal.timeout(6500),
    });
    if (response.ok) return readPrices(await response.json());
  } catch {
    // Manual estimates remain available during outages.
  }
  return readPrices(null);
}
