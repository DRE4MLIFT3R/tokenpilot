import { describe, expect, it } from "vitest";

import { generateReport } from "../src/lib/report-engine";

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

describe("Report Engine", () => {
  it("does not increase the current cost", () => {
    const report = generateReport([workload]);

    expect(
      report.optimizedMonthlyCost
    ).toBeLessThanOrEqual(report.currentMonthlyCost);
  });

  it("attributes savings without double-counting", () => {
    const report = generateReport([workload]);

    const total = Object.values(
      report.savingsBreakdown
    ).reduce((sum, value) => sum + value, 0);

    expect(total).toBeCloseTo(report.monthlySavings);
  });

  it("aggregates multiple workload lines", () => {
    const single = generateReport([workload]);

    const multiple = generateReport([
      workload,
      workload,
    ]);

    expect(
      multiple.currentMonthlyCost
    ).toBeCloseTo(single.currentMonthlyCost * 2);

    expect(multiple.lines.length).toBe(2);
  });

  it("does not route frontier workloads", () => {
    const report = generateReport([{
      ...workload,
      qualityRequirement: "frontier",
    }]);

    expect(report.lines[0].strategy).not.toBe("route");
  });
});