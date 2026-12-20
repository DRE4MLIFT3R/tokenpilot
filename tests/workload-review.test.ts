import { describe, expect, it } from "vitest";
import { intakeExample } from "../src/lib/ai/intake-examples";
import { validateIntakeResponse } from "../src/lib/ai/intake-schema";
import { generateReport } from "../src/lib/report-engine";
import {
  percentageLabel,
  percentageOptions,
  validateWorkloadDraft,
} from "../src/lib/workload-review";

describe("Offline workload review", () => {
  it.each(["single", "multiple"] as const)("validates and calculates the %s example", (kind) => {
    const example = intakeExample(kind);
    expect(validateIntakeResponse(example).success).toBe(true);
    const draft = validateWorkloadDraft(example.workloads.map((line) => line.workload));
    expect(draft.success).toBe(true);
    if (!draft.success) throw Error(draft.message);
    const report = generateReport(draft.workloads);
    expect(report.lines.length).toBe(kind === "single" ? 1 : 2);
    expect(report.currentMonthlyCost).toBeGreaterThan(0);
    expect(report.optimizedMonthlyCost).toBeLessThanOrEqual(report.currentMonthlyCost);
    expect(report.annualSavings).toBeCloseTo(report.monthlySavings * 12);
  });

  it("returns independent example drafts", () => {
    const edited = intakeExample();
    edited.workloads[0].workload.requestsPerMonth = 1;
    expect(intakeExample().workloads[0].workload.requestsPerMonth).toBe(40000);
  });

  it("identifies the workload and field for invalid usage", () => {
    const lines = intakeExample("multiple").workloads.map((line) => line.workload);
    lines[1].inputTokens = NaN;
    const result = validateWorkloadDraft(lines);
    expect(result).toMatchObject({
      success: false,
      message: expect.stringContaining("Workload 2 — input tokens"),
    });
  });

  it("rejects mismatched models", () => {
    const line = intakeExample().workloads[0].workload;
    const result = validateWorkloadDraft([{ ...line, provider: "google" }]);
    expect(result).toMatchObject({ success: false, message: expect.stringContaining("model id") });
  });

  it("preserves a valid zero volume", () => {
    const line = intakeExample().workloads[0].workload;
    const result = validateWorkloadDraft([{ ...line, requestsPerMonth: 0 }]);
    expect(result).toMatchObject({ success: true, workloads: [{ requestsPerMonth: 0 }] });
  });

  it("rejects missing or excessive workload counts", () => {
    const line = intakeExample().workloads[0].workload;
    expect(validateWorkloadDraft([]).success).toBe(false);
    expect(validateWorkloadDraft(Array.from({ length: 21 }, () => line)).success).toBe(false);
  });
});

describe("Workload share options", () => {
  it("retains custom and boundary proportions without rounding", () => {
    expect(percentageOptions(0.42, [0, 30, 50, 100])).toEqual([0, 0.3, 0.42, 0.5, 1]);
    expect(percentageOptions(1, [0, 100])).toEqual([0, 1]);
    expect(percentageOptions(0.37125, [0, 100])).toContain(0.37125);
    expect(percentageLabel(0.37125)).toBe("37.125%");
  });

  it("ignores invalid custom values", () => {
    for (const invalid of [NaN, Infinity, -0.1, 1.1, undefined]) {
      expect(percentageOptions(invalid, [0, 30, 100])).toEqual([0, 0.3, 1]);
    }
  });
});

describe("Mock review-to-report pipeline", () => {
  it("calculates only after an independently validated draft is explicitly accepted", async () => {
    const { extractWorkload } = await import("../src/lib/ai/intake-engine");
    const fixture = intakeExample("multiple");
    const result = await extractWorkload(
      { description: "Illustrative two-workload response used for offline testing." },
      {
        name: "mock",
        model: "fixture",
        generate: async () => JSON.stringify(fixture),
      },
    );
    expect(result.success).toBe(true);
    if (!result.success) throw Error(result.message);
    const edited = result.data.workloads.map((line) => line.workload);
    edited[0] = { ...edited[0], requestsPerMonth: 0 };
    const accepted = validateWorkloadDraft(edited);
    expect(accepted.success).toBe(true);
    if (!accepted.success) throw Error(accepted.message);
    expect(generateReport(accepted.workloads).lines[0].currentMonthlyCost).toBe(0);
    expect(fixture.workloads[0].workload.requestsPerMonth).toBe(40000);
  });
});
