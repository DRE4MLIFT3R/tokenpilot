import { describe, expect, it } from "vitest";

import {
  calculatePricingSavings,
} from "../src/lib/optimization-engine";

import type {
  WorkloadLine,
} from "../src/lib/workload-schema";

const workload: WorkloadLine = {
  provider: "openai",
  modelId: "gpt-6.2-sol",
  requestsPerMonth: 100000,
  inputTokens: 2000,
  outputTokens: 500,
  taskType: "chat",
  qualityRequirement: "balanced",
  repeatedPrefixShare: 0,
  batchEligibleShare: 0,
};

describe("Optimization Engine", () => {
  it("returns zero savings without optimization", () => {
    expect(
      calculatePricingSavings(workload).monthlySavings
    ).toBe(0);
  });

  it("calculates batch savings", () => {
    const result = calculatePricingSavings({
      ...workload,
      batchEligibleShare: 0.5,
    });

    expect(result.batchSavings).toBeCloseTo(225);
  });

  it("calculates cache savings", () => {
    const result = calculatePricingSavings({
      ...workload,
      repeatedPrefixShare: 0.75,
    });

    expect(result.cacheSavings).toBeCloseTo(213);
  });

  it("prevents double-counting", () => {
    const result = calculatePricingSavings({
      ...workload,
      repeatedPrefixShare: 0.75,
      batchEligibleShare: 0.5,
    });

    expect(result.batchSavings).toBeCloseTo(225);
    expect(result.cacheSavings).toBeCloseTo(106.5);
    expect(result.optimizedMonthlyCost).toBeCloseTo(568.5);
  });

  it("rejects undersized cache prefixes", () => {
    const result = calculatePricingSavings({
      ...workload,
      repeatedPrefixShare: 0.1,
    });

    expect(result.cacheSavings).toBe(0);
  });
});