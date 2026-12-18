import { MODELS as bundledCatalog } from "../data/models";
import { MODEL_PROFILES } from "../data/model-tiers";
import { calculateCurrentCost } from "./cost-engine";
import { calculatePricingSavings } from "./optimization-engine";
import { canCompare, qualifies, minimumTier } from "./pricing-policy";
import type { WorkloadLine } from "./workload-schema";

export function getModelRecommendations(
  workload: WorkloadLine,
  priceCatalog = bundledCatalog,
) {
  const current = calculateCurrentCost(workload, priceCatalog);
  if (
    !canCompare(workload) ||
    !workload.requestsPerMonth ||
    !current.monthlyCost
  )
    return [];
  const required = minimumTier[workload.qualityRequirement];
  return priceCatalog
    .filter((m) => qualifies(m.id, workload))
    .map((m) => {
      const costs = calculatePricingSavings(
        { ...workload, modelId: m.id, provider: m.provider },
        priceCatalog,
      );
      const profile = MODEL_PROFILES[m.id];
      const qualityTier = profile.tiers[workload.taskType];
      const monthlySavings = current.monthlyCost - costs.optimizedMonthlyCost;
      const tradeOff =
        m.id === workload.modelId
          ? "No model migration required."
          : m.provider !== workload.provider
            ? "Provider change requires an API and data-policy review."
            : "Same provider. Check model-specific behavior.";
      return {
        modelId: m.id,
        modelName: m.name,
        provider: m.provider,
        qualityTier,
        monthlyCost: costs.currentMonthlyCost,
        optimizedMonthlyCost: costs.optimizedMonthlyCost,
        monthlySavings,
        annualSavings: monthlySavings * 12,
        source:
          bundledCatalog.find((entry) => entry.id === m.id)?.sourceUrl ??
          profile.source,
        qualitySource: profile.source,
        tradeOff,
        costs,
        reason: `Estimated tier ${qualityTier} meets the tier ${required} minimum for ${workload.taskType}. ${tradeOff} Test on representative prompts.`,
      };
    })
    .sort(
      (a, b) =>
        a.optimizedMonthlyCost - b.optimizedMonthlyCost ||
        Number(b.modelId === workload.modelId) -
          Number(a.modelId === workload.modelId) ||
        b.qualityTier - a.qualityTier ||
        Number(b.provider === workload.provider) -
          Number(a.provider === workload.provider) ||
        a.modelId.localeCompare(b.modelId),
    )
    .slice(0, 3);
}
