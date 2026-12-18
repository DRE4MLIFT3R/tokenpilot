import { MODELS as bundledCatalog } from "../data/models";


import {
  workloadLineSchema,
  workloadSchema,
  type WorkloadLine,
} from "./workload-schema";

const TOKENS_PER_MILLION = 1_000_000;

export function calculateCurrentCost(workload: WorkloadLine, priceCatalog = bundledCatalog) {
  const validated = workloadLineSchema.parse(workload);

  const model = priceCatalog.find(entry => entry.id === validated.modelId);

  if (!model) {
    throw new Error("Model not found");
  }

  // Prevent inaccurate estimates outside supported pricing ranges.
  if (
    model.provider === "openai" &&
    validated.inputTokens > 272_000
  ) {
    throw new Error("Long-context pricing not implemented yet");
  }

  if (
    model.id === "claude-haiku-5-5" &&
    validated.inputTokens > 100_000
  ) {
    throw new Error("Long-context pricing not implemented yet");
  }

  const totalInputTokens =
    validated.requestsPerMonth * validated.inputTokens;

  const totalOutputTokens =
    validated.requestsPerMonth * validated.outputTokens;

  const inputCost =
    (totalInputTokens / TOKENS_PER_MILLION) *
    model.inputPrice;

  const outputCost =
    (totalOutputTokens / TOKENS_PER_MILLION) *
    model.outputPrice;

  const monthlyCost = inputCost + outputCost;

  return {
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

export function calculateTotalCost(workloads: WorkloadLine[], priceCatalog = bundledCatalog) {
  const validated = workloadSchema.parse(workloads);

  const breakdown = validated.map(item => calculateCurrentCost(item, priceCatalog));

  const monthlyCost = breakdown.reduce(
    (total, item) => total + item.monthlyCost,
    0
  );

  return {
    breakdown,
    monthlyCost,
    annualCost: monthlyCost * 12,
  };
}