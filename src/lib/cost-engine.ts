import { effectivePrice } from "./pricing-policy";
import { MODELS as bundledCatalog } from "../data/models";

import {
  workloadLineSchema,
  workloadSchema,
  type WorkloadLine,
} from "./workload-schema";

const TOKENS_PER_MILLION = 1_000_000;

export function calculateCurrentCost(
  workload: WorkloadLine,
  priceCatalog = bundledCatalog,
) {
  const validated = workloadLineSchema.parse(workload);

  const entries = priceCatalog.filter(
    (entry) => entry.id === validated.modelId,
  );
  const raw = entries[0];

  if (!raw) {
    throw new Error("Model not found");
  }

  if (entries.length !== 1 || raw.provider !== validated.provider)
    throw new Error("Ambiguous model or provider mismatch");
  const { model, warnings } = effectivePrice(raw, validated);
  const valid = (rate: number) => Number.isFinite(rate) && rate > 0;
  if (
    !valid(model.inputPrice) ||
    !valid(model.outputPrice) ||
    (model.cacheReadPrice !== undefined &&
      (!valid(model.cacheReadPrice) ||
        model.cacheReadPrice > model.inputPrice)) ||
    (model.cacheWritePrice !== undefined && !valid(model.cacheWritePrice))
  )
    throw new Error("Invalid model pricing");
  if (
    model.provider === "deepseek" &&
    (validated.outputTokens > 393216 ||
      validated.inputTokens + validated.outputTokens > 1048576)
  )
    throw new Error("DeepSeek context or output limit exceeded");

  // Prevent inaccurate estimates outside supported pricing ranges.
  if (model.provider === "openai" && validated.inputTokens > 272_000) {
    throw new Error("Long-context pricing not implemented yet");
  }

  if (model.id === "claude-haiku-5-5" && validated.inputTokens > 100_000) {
    throw new Error("Long-context pricing not implemented yet");
  }

  const totalInputTokens = validated.requestsPerMonth * validated.inputTokens;

  const totalOutputTokens = validated.requestsPerMonth * validated.outputTokens;

  const inputCost = (totalInputTokens / TOKENS_PER_MILLION) * model.inputPrice;

  const outputCost =
    (totalOutputTokens / TOKENS_PER_MILLION) * model.outputPrice;

  const monthlyCost = inputCost + outputCost;

  if (!Number.isFinite(monthlyCost * 12))
    throw new Error("Cost exceeds numeric range");
  return {
    warnings,
    effectiveModel: model,
    modelId: model.id,
    modelName: model.name,
    totalInputTokens,
    totalOutputTokens,
    inputCost,
    outputCost,
    monthlyCost,
    annualCost: monthlyCost * 12,
  };
}

export function calculateTotalCost(
  workloads: WorkloadLine[],
  priceCatalog = bundledCatalog,
) {
  const validated = workloadSchema.parse(workloads);

  const breakdown = validated.map((item) =>
    calculateCurrentCost(item, priceCatalog),
  );

  const monthlyCost = breakdown.reduce(
    (total, item) => total + item.monthlyCost,
    0,
  );

  return {
    breakdown,
    monthlyCost,
    annualCost: monthlyCost * 12,
  };
}
