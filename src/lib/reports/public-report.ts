import { z } from "zod";
import { workloadLineSchema, workloadSchema, type WorkloadLine } from "../workload-schema";
import { generateReport } from "../report-engine";
import type { ReviewedModel } from "../price-review";

export const reportIdSchema = z.string().uuid();
export const createReportSchema = z.object({ workloads: workloadSchema }).strict();
const cost = z.number().finite().nonnegative();
const breakdown = z.object({ modelSwitch: cost, routing: cost, caching: cost, batch: cost }).strict();

export const publicReportSchema = z.object({
  version: z.literal(1),
  createdAt: z.string().datetime(),
  pricingStatus: z.string().max(1000),
  currentMonthlyCost: cost,
  optimizedMonthlyCost: cost,
  monthlySavings: cost,
  annualSavings: cost,
  savingsPercentage: cost,
  committedSavings: cost,
  costWithCommitment: cost,
  qualityMet: z.boolean(),
  savingsBreakdown: breakdown,
  lines: z.array(z.object({
    workload: workloadLineSchema,
    currentModel: z.string().max(120),
    recommendedModel: z.string().max(240),
    strategy: z.enum(["keep", "switch", "route"]),
    currentMonthlyCost: cost,
    optimizedMonthlyCost: cost,
    monthlySavings: cost,
    qualityMet: z.boolean(),
    reason: z.string().max(500),
    warnings: z.array(z.string().max(500)).max(25),
    options: z.array(z.object({
      model: z.string().max(120),
      tier: z.number().int().min(1).max(3),
      optimizedMonthlyCost: cost,
      tradeOff: z.string().max(300),
    }).strict()).max(3),
  }).strict()).min(1).max(20),
}).strict();
export type PublicReport = z.infer<typeof publicReportSchema>;

/** Recompute on the server; never accept client-provided amounts or free-text user data. */
export function buildPublicReport(
  workloads: WorkloadLine[],
  catalog: ReviewedModel[],
  pricingStatus: string,
  now = new Date(),
): PublicReport {
  const validated = workloadSchema.parse(workloads);
  const result = generateReport(validated, catalog);
  const value: PublicReport = {
    version: 1,
    createdAt: now.toISOString(),
    pricingStatus,
    currentMonthlyCost: result.currentMonthlyCost,
    optimizedMonthlyCost: result.optimizedMonthlyCost,
    monthlySavings: Math.max(0, result.monthlySavings),
    annualSavings: Math.max(0, result.annualSavings),
    savingsPercentage: Math.max(0, result.savingsPercentage),
    committedSavings: result.committedSavings,
    costWithCommitment: result.costWithCommitment,
    qualityMet: result.qualityMet,
    savingsBreakdown: result.savingsBreakdown,
    lines: result.lines.map((line, index) => ({
      workload: validated[index],
      currentModel: line.currentModel,
      recommendedModel: line.recommendedModel,
      strategy: line.strategy,
      currentMonthlyCost: line.currentMonthlyCost,
      optimizedMonthlyCost: line.optimizedMonthlyCost,
      monthlySavings: Math.max(0, line.monthlySavings),
      qualityMet: line.qualityMet,
      reason: line.reason,
      warnings: line.warnings,
      options: line.recommendations.map((option) => ({
        model: option.modelName,
        tier: option.qualityTier,
        optimizedMonthlyCost: option.optimizedMonthlyCost,
        tradeOff: option.tradeOff,
      })),
    })),
  };
  return publicReportSchema.parse(value);
}
export const formatReportMoney = (amount: number) => new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", maximumFractionDigits: 2,
}).format(amount);
export const compactReportMoney = (amount: number) => new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1,
}).format(amount);
