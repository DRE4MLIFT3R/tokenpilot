import type { IntakeResponse } from "./intake-schema";

const support: IntakeResponse["workloads"][number] = {
  workload: {
    provider: "openai",
    modelId: "gpt-6.2-sol",
    requestsPerMonth: 40000,
    inputTokens: 2000,
    outputTokens: 500,
    taskType: "chat",
    qualityRequirement: "balanced",
    repeatedPrefixShare: 0,
    batchEligibleShare: 0,
  },
  inferredFields: ["qualityRequirement", "repeatedPrefixShare", "batchEligibleShare"],
  assumptions: ["Balanced quality, no caching or batch traffic assumed."],
};

const extraction: IntakeResponse["workloads"][number] = {
  workload: {
    provider: "anthropic",
    modelId: "claude-haiku-5-5",
    requestsPerMonth: 120000,
    inputTokens: 800,
    outputTokens: 120,
    taskType: "classification",
    qualityRequirement: "balanced",
    repeatedPrefixShare: 0.37,
    batchEligibleShare: 0.65,
    easyRequestShare: 0.42,
  },
  inferredFields: ["qualityRequirement"],
  assumptions: ["Balanced quality is assumed; all usage shares are illustrative."],
};

/** Explicit example data only. This is not an AI model or a live API response. */
export function intakeExample(kind: "single" | "multiple" = "single"): IntakeResponse {
  return structuredClone({
    workloads: kind === "single" ? [support] : [support, extraction],
    clarifyingQuestions: [],
    warnings: ["Illustrative example. Review the assumptions before calculating."],
  });
}
