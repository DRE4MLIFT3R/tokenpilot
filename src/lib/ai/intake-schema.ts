
import { z } from "zod";
import { workloadLineSchema } from "../workload-schema";

export const MAX_INPUT_CHARS = 4000;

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
  workloads: z.array(intakeLineSchema)
   .max(20),
  warnings: z.array(z.string().max(300)).max(20),
}).strict();

export type IntakeRequest =
  z.infer<typeof intakeRequestSchema>;

export type IntakeResponse =
  z.infer<typeof intakeResponseSchema>;

export type InferredField =
  z.infer<typeof inferredFieldSchema>;

export function validateIntakeResponse(data: unknown) {
  return intakeResponseSchema.safeParse(data);
}
