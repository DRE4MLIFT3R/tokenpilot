import { it, expect } from "vitest";
import { MODELS } from "../src/data/models";
import { MODEL_PROFILES } from "../src/data/model-tiers";
import { calculateCurrentCost } from "../src/lib/cost-engine";
import { calculatePricingSavings } from "../src/lib/optimization-engine";
import { generateReport } from "../src/lib/report-engine";
import { getModelRecommendations } from "../src/lib/recommendation-engine";
import { calculateRouting } from "../src/lib/routing-engine";
import { readPrices } from "../src/lib/live-pricing";
import { workloadSchema, type WorkloadLine } from "../src/lib/workload-schema";
const base: WorkloadLine = {
  provider: "openai",
  modelId: "gpt-6.3-astra",
  requestsPerMonth: 100,
  inputTokens: 2000,
  outputTokens: 500,
  taskType: "chat",
  qualityRequirement: "balanced",
  batchEligibleShare: 0,
  repeatedPrefixShare: 0,
};
const ds: WorkloadLine = {
  ...base,
  provider: "deepseek",
  modelId: "deepseek-flash",
  requestsPerMonth: 100000,
  inputTokens: 1000,
};
const now = Date.parse("2026-12-19T00:00:00Z");
const feed = (offset = 0, price = 0.15) =>
  readPrices(
    {
      rates: {
        [ds.modelId]: {
          syncedAt: new Date(now + offset).toISOString(),
          inputPrice: price,
          outputPrice: 0.6,
          cacheReadPrice: 0.003,
        },
      },
    },
    now,
  );
it.each([
  [0, 45],
  [0.5, 67.5],
  [1, 90],
])("uses peak share %s with either price source", (deepseekPeakShare, cost) => {
  for (const prices of [MODELS, feed().models]) {
    const w = { ...ds, deepseekPeakShare };
    expect(calculateCurrentCost(w, prices).monthlyCost).toBeCloseTo(cost);
    expect(generateReport([w], prices).currentMonthlyCost).toBeCloseTo(cost);
  }
});
it("scales cache savings with peak traffic", () => {
  const w = { ...ds, repeatedPrefixShare: 1 };
  expect(
    calculatePricingSavings({ ...w, deepseekPeakShare: 1 }).cacheSavings,
  ).toBeCloseTo(
    2 * calculatePricingSavings({ ...w, deepseekPeakShare: 0 }).cacheSavings,
  );
});
it("rejects an unrecognized DeepSeek window", () =>
  expect(feed(0, 0.23).fallbackIds).toContain(ds.modelId));
it("rejects future timestamps", () =>
  expect(feed(600000).fallbackIds).toContain(ds.modelId));
it("reports stale rates independently of fallback", () =>
  expect(feed(-37 * 3600000).staleIds).toEqual([ds.modelId]));
it("does not lose a request to floating point rounding", () =>
  expect(
    calculatePricingSavings({ ...base, batchEligibleShare: 0.29 })
      .batchRequests,
  ).toBe(29));
it("keeps interactive traffic when caching wins", () => {
  const result = calculatePricingSavings({
    ...base,
    outputTokens: 0,
    repeatedPrefixShare: 1,
    batchEligibleShare: 1,
  });
  expect(result.batchRequests).toBe(0);
  expect(result.cacheSavings).toBeGreaterThan(result.currentMonthlyCost / 2);
});
it("never assumes a cache hit on the only request", () =>
  expect(
    calculatePricingSavings({
      ...base,
      requestsPerMonth: 1,
      repeatedPrefixShare: 1,
    }).cacheSavings,
  ).toBe(0));
it("matches an exhaustive search over all integer batch allocations", () => {
  for (let n = 1; n <= 20; n++)
    for (const outputTokens of [0, 220, 500]) {
      const r = calculatePricingSavings({
        ...base,
        requestsPerMonth: n,
        outputTokens,
        batchEligibleShare: 1,
        repeatedPrefixShare: 1,
      });
      const savings = Array.from({ length: n + 1 }, (_, b) => {
        const i = n - b,
          hits = Math.max(0, Math.min(i - 1, i * 0.8));
        return (
          (b * (2000 * 8 + outputTokens * 40)) / 2e6 +
          Math.max(0, (2000 * (i * 8 - hits * 0.4 - (i - hits) * 10)) / 1e6)
        );
      });
      expect(r.monthlySavings).toBeCloseTo(Math.max(...savings), 10);
    }
});
it("uses separate whole requests on both routes and meets quality", () => {
  const r = calculateRouting({ ...base, easyRequestShare: 0.29 });
  expect(r?.easyRequests).toBe(29);
  expect(r?.complexRequests).toBe(71);
  expect(MODEL_PROFILES[r!.routedModelId].tiers.chat).toBeGreaterThanOrEqual(2);
});
it("excludes sub-tier small models even at low prices", () =>
  expect(
    calculateRouting(
      base,
      MODELS.filter((m) => [base.modelId, "gpt-6-luna"].includes(m.id)),
    ),
  ).toBeNull());
it("disables routing for zero easy share", () =>
  expect(calculateRouting({ ...base, easyRequestShare: 0 })).toBeNull());
it("flags unmet quality without advertising savings", () => {
  const r = generateReport([
    {
      ...base,
      modelId: "gpt-6-luna",
      qualityRequirement: "frontier",
      batchEligibleShare: 1,
    },
  ]);
  expect(r.qualityMet).toBe(false);
  expect(r.monthlySavings).toBe(0);
});
it("includes a higher-list-price switch if it is cheaper after discounts", () => {
  const models = MODELS.filter((m) =>
    [ds.modelId, "gpt-6.2-sol"].includes(m.id),
  ).map((m) =>
    m.provider === "openai" ? { ...m, inputPrice: 0.36, outputPrice: 1.44 } : m,
  );
  const r = generateReport([{ ...ds, batchEligibleShare: 1 }], models);
  expect(r.lines[0].strategy).toBe("switch");
  expect(r.optimizedMonthlyCost).toBeCloseTo(54);
  expect(r.savingsBreakdown.batch).toBeCloseTo(36);
});
it("orders ties deterministically", () =>
  expect(getModelRecommendations(base)).toEqual(
    getModelRecommendations(base, [...MODELS].reverse()),
  ));
it("rejects invalid prices", () =>
  expect(() =>
    calculateCurrentCost(
      base,
      MODELS.map((m) => ({ ...m, inputPrice: Infinity })),
    ),
  ).toThrow());
it("guards duplicate IDs", () =>
  expect(() => calculateCurrentCost(base, [...MODELS, ...MODELS])).toThrow());
it("checks output limits", () =>
  expect(() =>
    calculateCurrentCost({ ...ds, outputTokens: 400000 }),
  ).toThrow());
it("rejects out-of-range shares", () =>
  expect(
    workloadSchema.safeParse([{ ...base, easyRequestShare: 1.1 }]).success,
  ).toBe(false));
it("handles zero cost", () =>
  expect(
    generateReport([{ ...base, requestsPerMonth: 0 }]).savingsPercentage,
  ).toBe(0));
it("reconciles all four levers across 18 models and 3 quality requirements", () => {
  for (const m of MODELS)
    for (const qualityRequirement of [
      "budget",
      "balanced",
      "frontier",
    ] as const) {
      const r = generateReport([
        {
          ...base,
          modelId: m.id,
          provider: m.provider,
          qualityRequirement,
          repeatedPrefixShare: 0.86,
          batchEligibleShare: 0.37,
        },
        ds,
      ]);
      expect(
        Object.values(r.savingsBreakdown).reduce((s, v) => s + v, 0),
      ).toBeCloseTo(r.monthlySavings, 8);
      expect(r.optimizedMonthlyCost).toBeGreaterThanOrEqual(0);
      expect(r.committedSavings).toBeCloseTo(r.optimizedMonthlyCost * 0.2);
      expect(r.annualSavings).toBeCloseTo(r.monthlySavings * 12);
    }
});
it("keeps pricing sources distinct from tier evidence", () => {
  for (const r of getModelRecommendations(base)) {
    expect(r.source).toBe(MODELS.find((m) => m.id === r.modelId)?.sourceUrl);
    expect(r.qualitySource).toBe(MODEL_PROFILES[r.modelId].source);
  }
});
it("keeps commitment separate from base savings", () => {
  const r = generateReport([base]);
  expect(r.currentMonthlyCost - r.costWithCommitment).toBeCloseTo(
    r.monthlySavings + r.committedSavings,
  );
});
it("ignores unknown workload fields by rejecting the payload", () => {
  expect(workloadSchema.safeParse([{ ...base, monthlyCost: 0 }]).success).toBe(
    false,
  );
});
it("avoids comparisons above the supported limits", () => {
  expect(getModelRecommendations({ ...base, inputTokens: 100001 })).toEqual([]);
  expect(calculateRouting({ ...base, outputTokens: 32001 })).toBeNull();
});
it("can run 20 workloads without changing inputs", () => {
  const before = JSON.stringify(MODELS);
  const r = generateReport(Array(20).fill(base));
  expect(r.lines.length).toBe(20);
  expect(JSON.stringify(MODELS)).toBe(before);
  expect(workloadSchema.safeParse(Array(21).fill(base)).success).toBe(false);
});
