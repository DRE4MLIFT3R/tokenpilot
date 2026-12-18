import { MODELS as bundledCatalog } from "../data/models";

import { qualifies, canCompare, whole } from "./pricing-policy";
import { calculateCurrentCost } from "./cost-engine";
import { calculatePricingSavings } from "./optimization-engine";
import type { WorkloadLine } from "./workload-schema";

export const ROUTING_SHARE = 0.3;

export function calculateRouting(
  workload: WorkloadLine,
  priceCatalog = bundledCatalog,
) {
  const current = calculateCurrentCost(workload, priceCatalog);

  const originalModel = priceCatalog.find(
    (entry) => entry.id === workload.modelId,
  );

  if (
    !originalModel ||
    originalModel.category === "small" ||
    workload.qualityRequirement === "frontier" ||
    workload.taskType === "agentic" ||
    workload.taskType === "code-generation" ||
    !canCompare(workload) ||
    !qualifies(originalModel.id, workload)
  ) {
    return null;
  }

  const share = workload.easyRequestShare ?? ROUTING_SHARE;
  const easyRequests = whole(workload.requestsPerMonth, share);

  if (easyRequests === 0 || easyRequests === workload.requestsPerMonth) {
    return null;
  }

  const complexRequests = workload.requestsPerMonth - easyRequests;

  const originalWorkload: WorkloadLine = {
    ...workload,
    requestsPerMonth: complexRequests,
  };

  const originalCost = calculatePricingSavings(originalWorkload, priceCatalog);

  const keepCurrent = calculatePricingSavings(workload, priceCatalog);

  const candidates = priceCatalog
    .filter(
      (model) =>
        model.category === "small" &&
        model.id !== workload.modelId &&
        qualifies(model.id, workload),
    )

    .map((model) => {
      const easyWorkload: WorkloadLine = {
        ...workload,
        modelId: model.id,
        provider: model.provider,
        requestsPerMonth: easyRequests,
      };

      const easyCost = calculatePricingSavings(easyWorkload, priceCatalog);

      const routedListCost =
        originalCost.currentMonthlyCost + easyCost.currentMonthlyCost;

      const optimizedCost =
        originalCost.optimizedMonthlyCost + easyCost.optimizedMonthlyCost;

      return {
        currentModel: originalModel.name,
        routedModel: model.name,
        routedModelId: model.id,
        easyRequests,
        complexRequests,

        routingSavings: current.monthlyCost - routedListCost,

        cacheSavings: originalCost.cacheSavings + easyCost.cacheSavings,

        batchSavings: originalCost.batchSavings + easyCost.batchSavings,

        optimizedMonthlyCost: optimizedCost,

        monthlySavings: current.monthlyCost - optimizedCost,

        annualSavings: (current.monthlyCost - optimizedCost) * 12,

        assumption:
          `Route ${easyRequests} of ${workload.requestsPerMonth} requests to ${model.name}. ` +
          (workload.easyRequestShare === undefined
            ? "30% is an illustrative minority of simple requests. "
            : "Using your easy-request share. ") +
          "Both models meet the estimated tier. Validate task separation before routing.",

        warnings: [...originalCost.warnings, ...easyCost.warnings],
      };
    })

    .filter(
      (result) =>
        result.routingSavings > 0 &&
        result.optimizedMonthlyCost < keepCurrent.optimizedMonthlyCost,
    )

    .sort(
      (a, b) =>
        a.optimizedMonthlyCost - b.optimizedMonthlyCost ||
        a.routedModelId.localeCompare(b.routedModelId),
    );

  return candidates[0] ?? null;
}
