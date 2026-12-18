import { MODELS as bundledCatalog } from "../data/models";

import { MODEL_PROFILES } from "../data/model-tiers";
import { calculateCurrentCost } from "./cost-engine";
import { calculatePricingSavings } from "./optimization-engine";
import type { WorkloadLine } from "./workload-schema";

export const ROUTING_SHARE = 0.3;

export function calculateRouting(workload: WorkloadLine, priceCatalog = bundledCatalog) {
  const current = calculateCurrentCost(workload, priceCatalog);

  const originalModel = priceCatalog.find(entry => entry.id === workload.modelId);

  if (
    !originalModel ||
    originalModel.category === "small" ||
    workload.qualityRequirement === "frontier" ||
    workload.taskType === "agentic" ||
    workload.taskType === "code-generation" ||
    workload.inputTokens > 100_000 ||
    workload.outputTokens > 32_000
  ) {
    return null;
  }

  const easyRequests = Math.floor(
    workload.requestsPerMonth * ROUTING_SHARE
  );

  if (easyRequests === 0) {
    return null;
  }

  const complexRequests =
    workload.requestsPerMonth - easyRequests;

  const originalWorkload: WorkloadLine = {
    ...workload,
    requestsPerMonth: complexRequests,
  };

  const originalCost =
    calculatePricingSavings(originalWorkload, priceCatalog);

  const keepCurrent = calculatePricingSavings(workload, priceCatalog);

  const candidates = priceCatalog
    .filter(
      (model) =>
        model.category === "small" &&
        model.id !== workload.modelId &&
        MODEL_PROFILES[model.id] !== undefined
    )

    .map((model) => {
      const easyWorkload: WorkloadLine = {
        ...workload,
        modelId: model.id,
        provider: model.provider,
        requestsPerMonth: easyRequests,
      };

      const easyCost =
        calculatePricingSavings(easyWorkload, priceCatalog);

      const routedListCost =
        originalCost.currentMonthlyCost +
        easyCost.currentMonthlyCost;

      const optimizedCost =
        originalCost.optimizedMonthlyCost +
        easyCost.optimizedMonthlyCost;

      return {
        currentModel: originalModel.name,
        routedModel: model.name,
        routedModelId: model.id,
        easyRequests,
        complexRequests,

        routingSavings:
          current.monthlyCost - routedListCost,

        cacheSavings:
          originalCost.cacheSavings +
          easyCost.cacheSavings,

        batchSavings:
          originalCost.batchSavings +
          easyCost.batchSavings,

        optimizedMonthlyCost: optimizedCost,

        monthlySavings:
          current.monthlyCost - optimizedCost,

        annualSavings:
          (current.monthlyCost - optimizedCost) * 12,

        assumption:
          "30% of requests are assumed to be independently " +
          "identifiable easy tasks. Validate quality before routing.",

        warnings: [
          ...originalCost.warnings,
          ...easyCost.warnings,
        ],
      };
    })

    .filter(
      (result) =>
        result.routingSavings > 0 &&
        result.optimizedMonthlyCost <
          keepCurrent.optimizedMonthlyCost
    )

    .sort(
      (a, b) =>
        a.optimizedMonthlyCost - b.optimizedMonthlyCost
    );

  return candidates[0] ?? null;
}