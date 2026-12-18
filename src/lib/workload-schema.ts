import { z } from "zod";
import { getModelById } from "../data/models";

export const workloadLineSchema = z
  .object({
    provider: z.enum([
      "openai",
      "anthropic",
      "google",
      "mistral",
      "deepseek",
      "together",
    ]),

    modelId: z.string().min(1),

    requestsPerMonth: z.number().int().min(0).max(1_000_000_000),

    inputTokens: z.number().int().min(0).max(1_000_000),

    outputTokens: z.number().int().min(0).max(1_000_000),

    taskType: z.enum([
      "chat",
      "classification",
      "summarization",
      "code-generation",
      "rag",
      "agentic",
    ]),

    qualityRequirement: z.enum(["frontier", "balanced", "budget"]),

    repeatedPrefixShare: z.number().min(0).max(1),

    batchEligibleShare: z.number().min(0).max(1),
    deepseekPeakShare: z.number().min(0).max(1).optional(),
    easyRequestShare: z.number().min(0).max(1).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const model = getModelById(data.modelId);

    if (!model || model.provider !== data.provider) {
      ctx.addIssue({
        code: "custom",
        path: ["modelId"],
        message: "Invalid model for the selected provider",
      });
    }
  });

export const workloadSchema = z.array(workloadLineSchema).min(1).max(20);

export type WorkloadLine = z.infer<typeof workloadLineSchema>;
