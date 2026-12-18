import { describe, expect, it } from "vitest";
import { calculateCurrentCost } from "../src/lib/cost-engine";
import type { WorkloadLine } from "../src/lib/workload-schema";

const workload: WorkloadLine = {
  provider: "openai",
  modelId: "gpt-6.2-sol",
  requestsPerMonth: 100000,
  inputTokens: 1000,
  outputTokens: 500,
  taskType: "chat",
  qualityRequirement: "balanced",
  repeatedPrefixShare: 0,
  batchEligibleShare: 0,
};

describe("Cost Engine", () => {
  it("calculates the correct input cost", () => {
    expect(calculateCurrentCost(workload).inputCost).toBe(200);
  });

  it("calculates the correct output cost", () => {
    expect(calculateCurrentCost(workload).outputCost).toBe(500);
  });

  it("calculates the correct monthly and annual costs", () => {
    const result = calculateCurrentCost(workload);

    expect(result.monthlyCost).toBe(700);
    expect(result.annualCost).toBe(8400);
  });

  it("rejects negative token values", () => {
    expect(() => calculateCurrentCost({
      ...workload,
      inputTokens: -100,
    })).toThrow();
  });
});