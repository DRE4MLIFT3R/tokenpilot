import { MODELS as bundledCatalog } from "../data/models";
import { calculateCurrentCost } from "./cost-engine";
import {
  calculatePricingSavings,
  ASSUMPTIONS,
} from "./optimization-engine";
import {
  getModelRecommendations,
} from "./recommendation-engine";
import { calculateRouting } from "./routing-engine";
import {
  workloadSchema,
  type WorkloadLine,
} from "./workload-schema";



interface SavingsBreakdown {
  modelSwitch: number;
  routing: number;
  caching: number;
  batch: number;
}

interface Plan {
  strategy: "keep" | "switch" | "route";
  recommendedModel: string;
  optimizedMonthlyCost: number;
  savings: SavingsBreakdown;
  reason: string;
  warnings: string[];
}

export function analyzeWorkload(workload: WorkloadLine, priceCatalog = bundledCatalog) {
  const current = calculateCurrentCost(workload, priceCatalog);

  const existing = calculatePricingSavings(workload, priceCatalog);

  const recommendations =
    getModelRecommendations(workload, priceCatalog);

  const routing = calculateRouting(workload, priceCatalog);

  const plans: Plan[] = [
    {
      strategy: "keep",
      recommendedModel: current.modelName,
      optimizedMonthlyCost:
        existing.optimizedMonthlyCost,

      savings: {
        modelSwitch: 0,
        routing: 0,
        caching: existing.cacheSavings,
        batch: existing.batchSavings,
      },

      reason:
        "Keep the existing model and optimize its usage.",

      warnings: existing.warnings,
    },
  ];

  // Evaluate full model switches.
  for (const recommendation of recommendations) {
    if (
      recommendation.modelId === workload.modelId ||
      recommendation.monthlyCost > current.monthlyCost
    ) {
      continue;
    }

    const model = priceCatalog.find(entry => entry.id === recommendation.modelId);

    if (!model) {
      continue;
    }

    const candidate: WorkloadLine = {
      ...workload,
      modelId: model.id,
      provider: model.provider,
    };

    const optimized =
      calculatePricingSavings(candidate, priceCatalog);

    plans.push({
      strategy: "switch",
      recommendedModel: model.name,
      optimizedMonthlyCost: optimized.optimizedMonthlyCost,

      savings: {
        modelSwitch:
          current.monthlyCost -
          optimized.currentMonthlyCost,

        routing: 0,
        caching: optimized.cacheSavings,
        batch: optimized.batchSavings,
      },

      reason: recommendation.reason,

      warnings: optimized.warnings,
    });
  }

  // Routing is an alternative to a full model switch.
  if (routing) {
    plans.push({
      strategy: "route",

      recommendedModel:
        `${routing.currentModel} + ${routing.routedModel}`,

      optimizedMonthlyCost:
        routing.optimizedMonthlyCost,

      savings: {
        modelSwitch: 0,
        routing: routing.routingSavings,
        caching: routing.cacheSavings,
        batch: routing.batchSavings,
      },

      reason: routing.assumption,

      warnings: routing.warnings,
    });
  }

  // Choose the lowest-cost evaluated plan.
  plans.sort(
    (a, b) =>
      a.optimizedMonthlyCost - b.optimizedMonthlyCost
  );

  const best = plans[0];

  const monthlySavings =
    current.monthlyCost - best.optimizedMonthlyCost;

  const committedSavings =
    best.optimizedMonthlyCost *
    ASSUMPTIONS.committedDiscount;

  return {
    currentModel: current.modelName,
    currentMonthlyCost: current.monthlyCost,

    ...best,

    monthlySavings,
    annualSavings: monthlySavings * 12,

    committedSavings,
    costWithCommitment:
      best.optimizedMonthlyCost - committedSavings,

    recommendations,
    routing,

    alternatives: plans,
  };
}

export function generateReport(
  workloads: WorkloadLine[], priceCatalog = bundledCatalog
) {
  const validated = workloadSchema.parse(workloads);

  const lines = validated.map(item => analyzeWorkload(item, priceCatalog));

  const sum = (
    field: (line: (typeof lines)[number]) => number
  ) => lines.reduce(
    (total, line) => total + field(line),
    0
  );

  const currentMonthlyCost = sum(
    (line) => line.currentMonthlyCost
  );

  const optimizedMonthlyCost = sum(
    (line) => line.optimizedMonthlyCost
  );

  const monthlySavings =
    currentMonthlyCost - optimizedMonthlyCost;

  const committedSavings = sum(
    (line) => line.committedSavings
  );

  return {
    lines,
    currentMonthlyCost,
    optimizedMonthlyCost,
    monthlySavings,
    annualSavings: monthlySavings * 12,

    savingsPercentage:
      currentMonthlyCost > 0
        ? monthlySavings / currentMonthlyCost * 100
        : 0,

    committedSavings,
    costWithCommitment:
      optimizedMonthlyCost - committedSavings,

    savingsBreakdown: {
      modelSwitch: sum(
        (line) => line.savings.modelSwitch
      ),
      routing: sum(
        (line) => line.savings.routing
      ),
      caching: sum(
        (line) => line.savings.caching
      ),
      batch: sum(
        (line) => line.savings.batch
      ),
    },

    leadType:
      monthlySavings > 1000
        ? "high-savings"
        : monthlySavings < 50
          ? "low-savings"
          : "standard",
  };
}

export type OptimizationReport =
  ReturnType<typeof generateReport>;