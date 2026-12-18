import type {
  ModelPrice,
  ModelCategory,
  Provider,
} from "../types/model";

export const PRICING_DATE = "2026-12-18";

export const PRICING_SOURCES: Record<Provider, string> = {
  openai: "https://platform.openai.com/pricing",
  anthropic: "https://platform.claude.com/docs/en/about-claude/pricing",
  google: "https://aistudio.google.com/docs/pricing",
  mistral: "https://docs.mistral.ai/inference/pricing",
  deepseek: "https://api-docs.deepseek.com/quick_start/pricing/",
  together: "https://www.together.ai/pricing",
};

function model(
  id: string,
  name: string,
  provider: Provider,
  category: ModelCategory,
  inputPrice: number,
  outputPrice: number,
  cacheReadPrice?: number,
  cacheWritePrice?: number,
  notes?: string
): ModelPrice {
  return {
    id,
    name,
    provider,
    category,
    inputPrice,
    outputPrice,
    cacheReadPrice,
    cacheWritePrice,
    sourceUrl: PRICING_SOURCES[provider],
    checkedAt: PRICING_DATE,
    notes,
  };
}

export const MODELS: ModelPrice[] = [
  // OpenAI
  model("gpt-6.3-astra", "GPT-6.3 Astra", "openai", "flagship",
    8, 40, 0.40, 10, "Short-context standard pricing"),

  model("gpt-6.2-sol", "GPT-6.2 Sol", "openai", "mid",
    2, 10, 0.10, 2.50, "Short-context standard pricing"),

  model("gpt-6-luna", "GPT-6 Luna", "openai", "small",
    0.10, 0.50, 0.01, 0.125, "Short-context standard pricing"),

  // Anthropic
  model("claude-fable-5-2", "Claude Fable 5.2",
    "anthropic", "flagship", 8, 40, 0.20, 10),

  model("claude-opus-5-5", "Claude Opus 5.5",
    "anthropic", "flagship", 4, 20, 0.20, 5),

  model("claude-sonnet-5-5", "Claude Sonnet 5.5",
    "anthropic", "mid", 2, 10, 0.10, 2.50),

  model("claude-haiku-5-5", "Claude Haiku 5.5",
    "anthropic", "small", 0.10, 0.50, 0.01, 0.125,
    "Base rates apply up to 100k input tokens"),

  // Google
  model("gemini-4-carbon", "Gemini 4 Carbon",
    "google", "flagship", 4, 20, 0.20),

  model("gemini-4-neon", "Gemini 4 Neon",
    "google", "mid", 3, 15, 0.15),

  model("gemini-3.5-flash-lite", "Gemini 3.5 Flash-Lite",
    "google", "small", 0.30, 2.50, 0.03, undefined,
    "Explicit cache storage may incur additional charges"),

  // Mistral
  model("mistral-large-4", "Mistral Large 4",
    "mistral", "flagship", 0.70, 2.10, 0.07),

  model("mistral-5-flash", "Mistral 5 Flash",
    "mistral", "mid", 0.21, 0.60, 0.025),

  model("mistral-5-nano", "Mistral 5 Nano",
    "mistral", "small", 0.105, 0.30, 0.0125),

  // DeepSeek - conservative peak pricing
  model("deepseek-v4-pro", "DeepSeek V4 Pro",
    "deepseek", "flagship", 1.32, 3.96, 0.044,
    undefined, "Peak pricing"),

  model("deepseek-flash", "DeepSeek V4.1 Flash",
    "deepseek", "small", 0.30, 1.20, 0.006,
    undefined, "Peak pricing"),

  // Together AI - hosted open-weight models
  model("together-kimi-k3.1-pro", "Kimi K3.1 Pro",
    "together", "flagship", 2, 10, 0.20),

  model("together-glm-5.3", "GLM 5.3",
    "together", "mid", 1.26, 3.96, 0.234),

  model("together-minimax-m3.1-flash", "MiniMax M3.1 Flash",
    "together", "small", 0.15, 0.60, 0.015),
];

export function getModelById(id: string) {
  return MODELS.find((item) => item.id === id);
}

export function getModelsByProvider(provider: Provider) {
  return MODELS.filter((item) => item.provider === provider);
}