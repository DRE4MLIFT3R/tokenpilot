import { z } from "zod";
import { workloadLineSchema } from "../workload-schema";

// The request can include a short conversation transcript after follow-up
// questions, so it is larger than the initial text box limit.
export const MAX_INPUT_CHARS = 8000;

export const intakeRequestSchema = z.object({
  description: z.string()
    .trim()
    .min(10)
    .max(MAX_INPUT_CHARS),
}).strict();

export const inferredFieldSchema = z.enum([
  "provider",
  "modelId",
  "requestsPerMonth",
  "inputTokens",
  "outputTokens",
  "taskType",
  "qualityRequirement",
  "repeatedPrefixShare",
  "batchEligibleShare",
  "deepseekPeakShare",
  "easyRequestShare",
]);

export const intakeLineSchema = z.object({
  workload: workloadLineSchema,
  inferredFields: z.array(inferredFieldSchema),
  assumptions: z.array(z.string().max(300)).max(12),
}).strict();

export const intakeResponseSchema = z.object({
  workloads: z.array(intakeLineSchema).max(20),
  // When a useful estimate cannot yet be made, the assistant can ask a
  // simple, non-technical question instead of returning a hard failure.
  clarifyingQuestions: z.array(z.string().trim().min(1).max(300))
    .max(3)
    .default([]),
  warnings: z.array(z.string().max(300)).max(20),
}).strict();

export type IntakeRequest = z.infer<typeof intakeRequestSchema>;
export type IntakeResponse = z.infer<typeof intakeResponseSchema>;
export type InferredField = z.infer<typeof inferredFieldSchema>;

export function validateIntakeResponse(data: unknown) {
  return intakeResponseSchema.safeParse(data);
}
