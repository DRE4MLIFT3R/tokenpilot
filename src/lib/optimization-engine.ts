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
  workload: WorkloadLine, priceCatalog = bundledCatalog
) {
  const current = calculateCurrentCost(workload, priceCatalog);
  const model = priceCatalog.find(entry => entry.id === workload.modelId);

  if (!model) {
    throw new Error("Model not found");
  }

  const warnings: string[] = [];

  const supportsBatch = [
    "openai",
    "anthropic",
    "google",
    "mistral",
  ].includes(model.provider);

  const batchRequests = supportsBatch
    ? Math.floor(
        workload.requestsPerMonth *
        workload.batchEligibleShare
      )
    : 0;

  if (!supportsBatch && workload.batchEligibleShare > 0) {
    warnings.push("Batch pricing not verified.");
  }

  const interactiveRequests =
    workload.requestsPerMonth - batchRequests;

  const costPerRequest =
    (
      workload.inputTokens * model.inputPrice +
      workload.outputTokens * model.outputPrice
    ) / MILLION;

  const batchSavings =
    batchRequests *
    costPerRequest *
    ASSUMPTIONS.batchDiscount;

  let prefixTokens = Math.floor(
    workload.inputTokens *
    workload.repeatedPrefixShare
  );

  if (
    model.provider === "mistral" ||
    model.provider === "deepseek"
  ) {
    prefixTokens = Math.floor(prefixTokens / 64) * 64;
  }

  let cacheSavings = 0;

  if (
    model.cacheReadPrice !== undefined &&
    prefixTokens >= CACHE_MINIMUM[model.provider] &&
    interactiveRequests > 1
  ) {
    const hitRate = Math.min(
      ASSUMPTIONS.cacheHitRate,
      (interactiveRequests - 1) / interactiveRequests
    );

    const writePrice =
      model.cacheWritePrice ?? model.inputPrice;

    const averageCachePrice =
      hitRate * model.cacheReadPrice +
      (1 - hitRate) * writePrice;

    cacheSavings = Math.max(
      0,
      (interactiveRequests * prefixTokens / MILLION) *
      (model.inputPrice - averageCachePrice)
    );
  }

  const optimizedMonthlyCost = Math.max(
    0,
    current.monthlyCost - batchSavings - cacheSavings
  );

  const monthlySavings =
    current.monthlyCost - optimizedMonthlyCost;

  const committedSavings =
    optimizedMonthlyCost * ASSUMPTIONS.committedDiscount;

  return {
    currentMonthlyCost: current.monthlyCost,
    optimizedMonthlyCost,
    monthlySavings,
    annualSavings: monthlySavings * 12,
    batchSavings,
    cacheSavings,
    committedSavings,
    costWithCommitment:
      optimizedMonthlyCost - committedSavings,
    savingsPercentage:
      current.monthlyCost > 0
        ? monthlySavings / current.monthlyCost * 100
        : 0,
    warnings,
  };
}