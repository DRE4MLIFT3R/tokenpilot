import { describe, expect, it } from "vitest";
import { calculateRouting } from "../src/lib/routing-engine";
import type { WorkloadLine } from "../src/lib/workload-schema";

const workload: WorkloadLine = {
  provider: "openai",
  modelId: "gpt-6.3-astra",
  requestsPerMonth: 100000,
  inputTokens: 2000,
  outputTokens: 500,
  taskType: "classification",
  qualityRequirement: "balanced",
  repeatedPrefixShare: 0.6,
  batchEligibleShare: 0.2,
};

describe("Routing Engine", () => {
  it("routes 30 percent of eligible requests", () => {
    const result = calculateRouting(workload);

    expect(result).not.toBeNull();
    expect(result?.easyRequests).toBe(30000);
    expect(result?.complexRequests).toBe(70000);
  });

  it("does not route frontier workloads", () => {
    const result = calculateRouting({
      ...workload,
      qualityRequirement: "frontier",
    });

    expect(result).toBeNull();
  });

  it("does not double-count routing and other savings", () => {
    const result = calculateRouting(workload);

    expect(result).not.toBeNull();

    if (!result) {
      throw new Error("Expected routing result");
    }

    const totalSavings =
      result.routingSavings +
      result.cacheSavings +
      result.batchSavings;

    expect(totalSavings).toBeCloseTo(
      result.monthlySavings
    );
  });

  it("returns no routing for zero requests", () => {
    expect(calculateRouting({
      ...workload,
      requestsPerMonth: 0,
    })).toBeNull();
  });
});