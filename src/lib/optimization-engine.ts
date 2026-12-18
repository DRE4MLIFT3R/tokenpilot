import { whole } from "./pricing-policy";
import { MODELS as bundledCatalog } from "../data/models";

import { calculateCurrentCost } from "./cost-engine";
import type { WorkloadLine } from "./workload-schema";

const MILLION = 1_000_000;

export const ASSUMPTIONS = {
  cacheHitRate: 0.8,
  batchDiscount: 0.5,
  committedDiscount: 0.2,
};

const CACHE_MINIMUM: Record<string, number> = {
  openai: 1024,
  anthropic: 512,
  google: 4096,
  mistral: 64,
  deepseek: 64,
  together: 4096,
};

export function calculatePricingSavings(
  workload: WorkloadLine,
  priceCatalog = bundledCatalog,
) {
  const current = calculateCurrentCost(workload, priceCatalog);
  const model = current.effectiveModel;
  const warnings = [...current.warnings];

  const supportsBatch = ["openai", "anthropic", "google", "mistral"].includes(
    model.provider,
  );

  const eligible = supportsBatch
    ? whole(workload.requestsPerMonth, workload.batchEligibleShare)
    : 0;

  if (!supportsBatch && workload.batchEligibleShare > 0) {
    warnings.push("Batch pricing not verified.");
  }

  const n = workload.requestsPerMonth;
  const unit = n > 0 ? current.monthlyCost / n : 0;
  let prefixTokens = whole(workload.inputTokens, workload.repeatedPrefixShare);
  if (["mistral", "deepseek"].includes(model.provider)) {
    prefixTokens = Math.floor(prefixTokens / 64) * 64;
  }
  const read = model.cacheReadPrice;
  const write = model.cacheWritePrice ?? model.inputPrice;
  const cacheable =
    read !== undefined && prefixTokens >= CACHE_MINIMUM[model.provider];
  if (n > 1 && workload.repeatedPrefixShare > 0 && !cacheable)
    warnings.push(
      "Caching excluded because the prefix is too short or a read rate is unavailable.",
    );

  function evaluate(batchRequests: number) {
    const interactiveRequests = n - batchRequests;
    // At least one miss to warm up each independent request stream.
    const hits = cacheable
      ? Math.max(
          0,
          Math.min(
            interactiveRequests - 1,
            ASSUMPTIONS.cacheHitRate * interactiveRequests,
          ),
        )
      : 0;
    const misses = interactiveRequests - hits;
    const savings =
      hits * (model.inputPrice - (read ?? model.inputPrice)) +
      misses * (model.inputPrice - write);
    const cacheSavings =
      hits > 0 ? Math.max(0, (savings * prefixTokens) / MILLION) : 0;
    const batchSavings = unit * batchRequests * ASSUMPTIONS.batchDiscount;
    return {
      batchRequests,
      interactiveRequests,
      cacheSavings,
      batchSavings,
      hitRate: cacheSavings > 0 ? hits / interactiveRequests : 0,
      total: cacheSavings + batchSavings,
    };
  }
  // On either side of the cold-start boundary savings are piecewise linear.
  // The best integer allocation lies at an endpoint or either adjacent integer.
  const boundary = 1 / (1 - ASSUMPTIONS.cacheHitRate);
  const candidates = new Set([
    eligible,
    0,
    n - Math.floor(boundary),
    n - Math.ceil(boundary),
  ]);
  const best = [...candidates]
    .filter((b) => b >= 0 && b <= eligible)
    .map(evaluate)
    .sort((a, b) => b.total - a.total || b.batchRequests - a.batchRequests)[0];
  const {
    batchRequests,
    interactiveRequests,
    cacheSavings,
    batchSavings,
    hitRate,
  } = best;
  if (batchRequests < eligible)
    warnings.push(
      "Some eligible requests stay interactive because caching costs less.",
    );
  if (cacheSavings > 0 && model.provider === "google")
    warnings.push("Optional cache storage fees are excluded.");
  const optimizedMonthlyCost = Math.max(
    0,
    current.monthlyCost - batchSavings - cacheSavings,
  );

  const monthlySavings = current.monthlyCost - optimizedMonthlyCost;

  const committedSavings = optimizedMonthlyCost * ASSUMPTIONS.committedDiscount;

  return {
    batchRequests,
    interactiveRequests,
    prefixTokens,
    hitRate,
    currentMonthlyCost: current.monthlyCost,
    optimizedMonthlyCost,
    monthlySavings,
    annualSavings: monthlySavings * 12,
    batchSavings,
    cacheSavings,
    committedSavings,
    costWithCommitment: optimizedMonthlyCost - committedSavings,
    savingsPercentage:
      current.monthlyCost > 0
        ? (monthlySavings / current.monthlyCost) * 100
        : 0,
    warnings,
  };
}
