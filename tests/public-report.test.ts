import { describe, expect, it } from "vitest";
import { MODELS } from "../src/data/models";
import { createReportSchema, buildPublicReport, publicReportSchema } from "../src/lib/reports/public-report";
import { intakeExample } from "../src/lib/ai/intake-examples";
import { generateReport } from "../src/lib/report-engine";

const workloads = intakeExample("multiple").workloads.map((item) => item.workload);
describe("Public report projection", () => {
  it("matches the deterministic report engine", () => {
    const report = buildPublicReport(workloads, MODELS, "Bundled test rates");
    const expected = generateReport(workloads, MODELS);
    expect(report.annualSavings).toBe(expected.annualSavings);
    expect(report.currentMonthlyCost).toBe(expected.currentMonthlyCost);
    expect(report.optimizedMonthlyCost).toBe(expected.optimizedMonthlyCost);
    expect(report.lines).toHaveLength(2);
    expect(report.lines[1].workload).toEqual(workloads[1]);
    expect(publicReportSchema.safeParse(report).success).toBe(true);
  });
  it("does not accept user identity, raw prompts or fabricated prices", () => {
    expect(createReportSchema.safeParse({ workloads, email: "person@example.invalid" }).success).toBe(false);
    expect(createReportSchema.safeParse({ workloads, description: "secret prompt" }).success).toBe(false);
    expect(createReportSchema.safeParse({ workloads, annualSavings: 999999 }).success).toBe(false);
    const report = buildPublicReport(workloads, MODELS, "Bundled test rates");
    expect(Object.keys(report).sort()).toEqual(["version", "createdAt", "pricingStatus", "currentMonthlyCost", "optimizedMonthlyCost", "monthlySavings", "annualSavings", "savingsPercentage", "committedSavings", "costWithCommitment", "qualityMet", "savingsBreakdown", "lines"].sort());
  });
  it("rejects unknown choices and too many workloads", () => {
    expect(createReportSchema.safeParse({ workloads: [{ ...workloads[0], modelId: "unknown" }] }).success).toBe(false);
    expect(createReportSchema.safeParse({ workloads: Array(21).fill(workloads[0]) }).success).toBe(false);
  });
  it("preserves zero usage and estimated quality warnings", () => {
    const report = buildPublicReport([{ ...workloads[0], requestsPerMonth: 0 }], MODELS, "Bundled test rates");
    expect(report.currentMonthlyCost).toBe(0);
    expect(report.annualSavings).toBe(0);
  });
  it("bounds the maximum number of rows and options", () => {
    const report = buildPublicReport(Array.from({ length: 20 }, () => workloads[0]), MODELS, "Bundled test rates");
    expect(JSON.stringify(report).length).toBeLessThan(60000);
    expect(report.lines.every((line) => line.options.length <= 3)).toBe(true);
  });
});
