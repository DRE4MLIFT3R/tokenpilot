import { describe, expect, it } from "vitest";
import {
  getModelRecommendations,
} from "../src/lib/recommendation-engine";
import type { WorkloadLine } from "../src/lib/workload-schema";

const workload: WorkloadLine = {
  provider: "openai",
  modelId: "gpt-6.3-astra",
  requestsPerMonth: 100000,
  inputTokens: 2000,
  outputTokens: 500,
  taskType: "classification",
  qualityRequirement: "balanced",
  repeatedPrefixShare: 0,
  batchEligibleShare: 0,
};

describe("Recommendation Engine", () => {
  it("returns no more than three models", () => {
    const result = getModelRecommendations(workload);

    expect(result.length).toBeGreaterThan(0);
    expect(result.length).toBeLessThanOrEqual(3);
  });

  it("preserves the frontier quality requirement", () => {
    const result = getModelRecommendations({
      ...workload,
      qualityRequirement: "frontier",
    });

    expect(result.length).toBeGreaterThan(0);

    expect(
      result.every((item) => item.qualityTier === 3)
    ).toBe(true);
  });

  it("sorts recommendations by optimized monthly cost", () => {
    const result = getModelRecommendations(workload);

    for (let i = 1; i < result.length; i++) {
      expect(
        result[i].optimizedMonthlyCost
      ).toBeGreaterThanOrEqual(
        result[i - 1].optimizedMonthlyCost
      );
    }
  });

  it("provides sources for recommendations", () => {
    const result = getModelRecommendations(workload);

    expect(
      result.every((item) => item.source.startsWith("https://"))
    ).toBe(true);
  });
});