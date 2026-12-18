import type { WorkloadLine } from "../lib/workload-schema";

export type TaskType = WorkloadLine["taskType"];

export type QualityTier = 1 | 2 | 3;

export interface ModelProfile {
  tiers: Record<TaskType, QualityTier>;
  source: string;
}

function profile(
  chat: QualityTier,
  classification: QualityTier,
  summarization: QualityTier,
  coding: QualityTier,
  rag: QualityTier,
  agentic: QualityTier,
  source: string
): ModelProfile {
  return {
    tiers: {
      chat,
      classification,
      summarization,
      "code-generation": coding,
      rag,
      agentic,
    },
    source,
  };
}

const OPENAI =
  "https://developers.openai.com/api/docs/guides/model-selection";

const CLAUDE =
  "https://platform.claude.com/docs/en/about-claude/models/choosing-a-model";

const MISTRAL_5 =
  "https://mistral.ai/news/mistral-5/";

const DEEPSEEK =
  "https://api-docs.deepseek.com/news/news260813/";

export const MODEL_PROFILES: Record<string, ModelProfile> = {
  "gpt-6.3-astra": profile(3, 3, 3, 3, 3, 3, OPENAI),

  "gpt-6.2-sol": profile(2, 2, 2, 2, 2, 2, OPENAI),

  "gpt-6-luna": profile(1, 2, 1, 1, 1, 1, OPENAI),

  "claude-fable-5-2": profile(3, 3, 3, 3, 3, 3, CLAUDE),

  "claude-opus-5-5": profile(3, 3, 3, 3, 3, 3, CLAUDE),

  "claude-sonnet-5-5": profile(2, 2, 2, 2, 2, 2, CLAUDE),

  "claude-haiku-5-5": profile(1, 2, 1, 1, 1, 1, CLAUDE),

  "gemini-4-carbon": profile(
    3, 3, 3, 3, 3, 3,
    "https://aistudio.google.com/models/carbon"
  ),

  "gemini-4-neon": profile(
    2, 2, 2, 3, 2, 3,
    "https://aistudio.google.com/models/neon"
  ),

  "gemini-3.5-flash-lite": profile(
    1, 2, 2, 1, 1, 1,
    "https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite"
  ),

  "mistral-large-4": profile(
    2, 2, 2, 3, 2, 3,
    "https://mistral.ai/news/mistral-large-4-oss/"
  ),

  "mistral-5-flash": profile(
    2, 2, 2, 2, 2, 2, MISTRAL_5
  ),

  "mistral-5-nano": profile(
    1, 2, 1, 1, 1, 1, MISTRAL_5
  ),

  "deepseek-v4-pro": profile(
    2, 2, 2, 3, 2, 3, DEEPSEEK
  ),

  "deepseek-flash": profile(
    2, 2, 2, 2, 2, 2, DEEPSEEK
  ),

  "together-kimi-k3.1-pro": profile(
    2, 2, 2, 3, 2, 3,
    "https://www.together.ai/blog/kimi-k3-1-pro-api"
  ),

  "together-glm-5.3": profile(
    2, 2, 2, 3, 2, 3,
    "https://www.together.ai/models/glm-5-3"
  ),

  "together-minimax-m3.1-flash": profile(
    1, 1, 1, 2, 1, 2,
    "https://www.together.ai/models/minimax-m3-1-flash"
  ),
};