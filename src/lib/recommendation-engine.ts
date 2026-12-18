import { MODELS as bundledCatalog } from "../data/models";

import { MODEL_PROFILES } from "../data/model-tiers";
import { calculateCurrentCost } from "./cost-engine";
import { calculatePricingSavings } from "./optimization-engine";
import type { WorkloadLine } from "./workload-schema";

const REQUIRED_TIERS = {
  frontier: 3,
  balanced: 2,
  budget: 1,
};

export function getModelRecommendations(
  workload: WorkloadLine, priceCatalog = bundledCatalog
) {
  const current = calculateCurrentCost(workload, priceCatalog);

  const minimumTier =
    REQUIRED_TIERS[workload.qualityRequirement];

  // Conservative recommendation limits until detailed
  // model context and output limits are verified.
  if (
    workload.inputTokens > 100_000 ||
    workload.outputTokens > 32_000
  ) {
    return [];
  }

  const recommendations = priceCatalog
    .filter((model) => {
      const profile = MODEL_PROFILES[model.id];

      return (
        profile !== undefined &&
        profile.tiers[workload.taskType] >= minimumTier
      );
    })

    .map((model) => {
      const candidateWorkload: WorkloadLine = {
        ...workload,
        modelId: model.id,
        provider: model.provider,
      };

      const baseline =
        calculateCurrentCost(candidateWorkload, priceCatalog);

      const optimized =
        calculatePricingSavings(candidateWorkload, priceCatalog);

      const quality =
        MODEL_PROFILES[model.id].tiers[workload.taskType];

      return {
        modelId: model.id,
        modelName: model.name,
        provider: model.provider,
        qualityTier: quality,
        monthlyCost: baseline.monthlyCost,
        optimizedMonthlyCost:
          optimized.optimizedMonthlyCost,

        monthlySavings:
          current.monthlyCost -
          optimized.optimizedMonthlyCost,

        annualSavings:
          (
            current.monthlyCost -
            optimized.optimizedMonthlyCost
          ) * 12,

        source: MODEL_PROFILES[model.id].source,

        reason:
          `Meets estimated tier ${minimumTier} ` +
          `requirement for ${workload.taskType}. ` +
          `Validate using your own prompts before migration.`,
      };
    })

    .sort(
      (a, b) =>
        a.optimizedMonthlyCost - b.optimizedMonthlyCost
    );

  return recommendations.slice(0, 3);
}