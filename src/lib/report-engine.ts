import { mixPrices, quotedCatalog, type ReviewedModel } from "./price-review";
import { qualifies, canCompare } from "./pricing-policy";
import { MODELS as bundledCatalog } from "../data/models";
import { calculateCurrentCost } from "./cost-engine";
import { calculatePricingSavings, ASSUMPTIONS } from "./optimization-engine";
import { getModelRecommendations } from "./recommendation-engine";
import { calculateRouting } from "./routing-engine";
import { workloadSchema, type WorkloadLine } from "./workload-schema";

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

function evaluatePlan(workload: WorkloadLine, priceCatalog = bundledCatalog) {
  const current = calculateCurrentCost(workload, priceCatalog);

  const existing = calculatePricingSavings(workload, priceCatalog);

  const recommendations = getModelRecommendations(workload, priceCatalog);

  const routing = calculateRouting(workload, priceCatalog);

  const meetsTier = qualifies(workload.modelId, workload);
  const plans: Plan[] = [
    {
      strategy: "keep",
      recommendedModel: current.modelName,
      optimizedMonthlyCost: existing.optimizedMonthlyCost,

      savings: {
        modelSwitch: 0,
        routing: 0,
        caching: existing.cacheSavings,
        batch: existing.batchSavings,
      },

      reason: !meetsTier
        ? "Current model falls below the estimated quality target. No qualifying option reduces the original bill."
        : !canCompare(workload)
          ? "Only the current model was evaluated due to long-context limits."
          : !current.monthlyCost
            ? "No billable usage for this workload."
            : existing.monthlySavings > 0
              ? "Keep the current model. Usage optimizations match or beat eligible alternatives."
              : "No cheaper eligible plan found for this workload.",

      warnings: [
        ...existing.warnings,
        ...(!meetsTier
          ? [
              "Quality target unmet. Review the higher-cost alternatives before proceeding.",
            ]
          : []),
      ],
    },
  ];

  // Evaluate full model switches.
  for (const recommendation of recommendations) {
    if (
      recommendation.modelId === workload.modelId ||
      recommendation.optimizedMonthlyCost > current.monthlyCost
    )
      continue;
    const optimized = recommendation.costs;
    // If switching raises list spend, charge that premium against both
    // discounts proportionally. Only show savings net of the premium.
    const delta = current.monthlyCost - optimized.currentMonthlyCost;
    const net = current.monthlyCost - optimized.optimizedMonthlyCost;
    const weight =
      delta >= 0
        ? 1
        : optimized.monthlySavings > 0
          ? Math.min(1, net / optimized.monthlySavings)
          : 0;
    plans.push({
      strategy: "switch",
      recommendedModel: recommendation.modelName,
      optimizedMonthlyCost: optimized.optimizedMonthlyCost,
      savings: {
        modelSwitch: Math.max(0, delta),
        routing: 0,
        caching: optimized.cacheSavings * weight,
        batch: optimized.batchSavings * weight,
      },
      reason: recommendation.reason,
      warnings: [
        ...optimized.warnings,
        ...(delta < 0
          ? [
              "Higher list cost. Displayed discounts are net of the model premium.",
            ]
          : []),
      ],
    });
  }

  // Routing is an alternative to a full model switch.
  if (routing) {
    plans.push({
      strategy: "route",

      recommendedModel: `${routing.currentModel} + ${routing.routedModel}`,

      optimizedMonthlyCost: routing.optimizedMonthlyCost,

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
  plans.sort((a, b) => a.optimizedMonthlyCost - b.optimizedMonthlyCost);

  const qualifying = plans.find((p) => p.strategy === "switch");
  const winner = meetsTier
    ? plans[0]
    : (qualifying ?? {
        ...plans[0],
        optimizedMonthlyCost: current.monthlyCost,
        reason: !canCompare(workload)
          ? "Quality cannot be confirmed outside the comparison range."
          : "The baseline model does not meet the selected quality tier. No qualifying plan fits the original spend.",
        savings: { modelSwitch: 0, routing: 0, batch: 0, caching: 0 },
        warnings: [
          "Quality target unmet. Savings withheld until a qualifying model is selected.",
        ],
      });
  const best = {
    ...winner,
    warnings: [...new Set([...current.warnings, ...winner.warnings])],
  };
  const qualityMet = winner.strategy !== "keep" || meetsTier;

  const monthlySavings = current.monthlyCost - best.optimizedMonthlyCost;

  const committedSavings =
    best.optimizedMonthlyCost * ASSUMPTIONS.committedDiscount;

  return {
    currentModel: current.modelName,
    currentMonthlyCost: current.monthlyCost,

    ...best,
    qualityMet,

    monthlySavings,
    annualSavings: monthlySavings * 12,

    committedSavings,
    costWithCommitment: best.optimizedMonthlyCost - committedSavings,

    recommendations,
    routing,

    alternatives: meetsTier
      ? plans
      : plans.filter((p) => p.strategy === "switch"),
  };
}

export function analyzeWorkload(
  workload: WorkloadLine,
  priceCatalog: ReviewedModel[] = bundledCatalog,
) {
  const plan = evaluatePlan(workload, priceCatalog);
  const drops = priceCatalog.filter((m) => m.discountCheck);
  if (!drops.length) return { ...plan, priceReview: null };
  function scenario(catalog: ReviewedModel[], months: number) {
    const outcome = evaluatePlan(workload, catalog);
    return {
      baseline: outcome.currentMonthlyCost * months,
      cost: outcome.optimizedMonthlyCost * months,
      model: outcome.recommendedModel,
      qualityMet: outcome.qualityMet,
    };
  }
  const latest = scenario(quotedCatalog(priceCatalog), 1);
  const relevant = new Set([
    workload.modelId,
    ...plan.recommendations.map((r) => r.modelId),
  ]);
  const affected = drops.filter(
    (m) =>
      relevant.has(m.id) ||
      latest.model.includes(m.name) ||
      plan.recommendedModel.includes(m.name),
  );
  if (!affected.length && latest.cost === plan.optimizedMonthlyCost)
    return { ...plan, priceReview: null };
  return {
    ...plan,
    priceReview: {
      drops: affected.map((m) => ({
        name: m.name,
        source: bundledCatalog.find((b) => b.id === m.id)?.sourceUrl,
        reference: m.discountCheck?.reference,
        changes: (m.discountCheck?.fields ?? []).map((field) => {
          const key = field as
            "inputPrice" | "outputPrice" | "cacheReadPrice" | "cacheWritePrice";
          return { field, normal: m[key], quote: m.discountCheck?.quote[key] };
        }),
      })),
      latest,
      weekMonth: scenario(mixPrices(priceCatalog, 7, 30), 1),
      weekYear: scenario(mixPrices(priceCatalog, 7, 365), 12),
    },
  };
}

export function generateReport(
  workloads: WorkloadLine[],
  priceCatalog = bundledCatalog,
) {
  const validated = workloadSchema.parse(workloads);

  const lines = validated.map((item) => analyzeWorkload(item, priceCatalog));

  const sum = (field: (line: (typeof lines)[number]) => number) =>
    lines.reduce((total, line) => total + field(line), 0);

  const currentMonthlyCost = sum((line) => line.currentMonthlyCost);

  const optimizedMonthlyCost = sum((line) => line.optimizedMonthlyCost);

  const monthlySavings = currentMonthlyCost - optimizedMonthlyCost;

  const committedSavings = sum((line) => line.committedSavings);

  return {
    lines,
    qualityMet: lines.every((line) => line.qualityMet),
    currentMonthlyCost,
    optimizedMonthlyCost,
    monthlySavings,
    annualSavings: monthlySavings * 12,

    savingsPercentage:
      currentMonthlyCost > 0 ? (monthlySavings / currentMonthlyCost) * 100 : 0,

    committedSavings,
    costWithCommitment: optimizedMonthlyCost - committedSavings,

    savingsBreakdown: {
      modelSwitch: sum((line) => line.savings.modelSwitch),
      routing: sum((line) => line.savings.routing),
      caching: sum((line) => line.savings.caching),
      batch: sum((line) => line.savings.batch),
    },

    leadType: lines.some((line) => !line.qualityMet)
      ? "standard"
      : monthlySavings > 1000
        ? "high-savings"
        : monthlySavings < 50
          ? "low-savings"
          : "standard",
  };
}

export type OptimizationReport = ReturnType<typeof generateReport>;
