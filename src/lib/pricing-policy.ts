import type { ModelPrice } from "../types/model";
import type { WorkloadLine } from "./workload-schema";
import { MODEL_PROFILES } from "../data/model-tiers";

export const minimumTier = { frontier: 3, balanced: 2, budget: 1 } as const;
export function qualifies(id: string, w: WorkloadLine) {
  const tier = MODEL_PROFILES[id]?.tiers[w.taskType];
  return tier !== undefined && tier >= minimumTier[w.qualityRequirement];
}
export function canCompare(w: WorkloadLine) {
  return w.inputTokens <= 100_000 && w.outputTokens <= 32_000;
}

// Round only floating-point noise near an integer, e.g. 100 * 0.29.
export function whole(count: number, share: number) {
  const n = count * share;
  return Math.min(count, Math.floor(n + n * Number.EPSILON));
}
export const deepseekOffPeak: Record<
  string,
  readonly [number, number, number]
> = {
  "deepseek-flash": [0.15, 0.6, 0.003],
  "deepseek-v4-pro": [0.66, 1.98, 0.022],
};
type Prices = Pick<ModelPrice, "inputPrice" | "outputPrice" | "cacheReadPrice">;
export function windowFactor(id: string, m: Prices) {
  const ref = deepseekOffPeak[id];
  if (!ref) return undefined;
  return [1, 2].find(
    (x) =>
      ref[0] * x === m.inputPrice &&
      ref[1] * x === m.outputPrice &&
      ref[2] * x === m.cacheReadPrice,
  );
}
export function effectivePrice(model: ModelPrice, w: WorkloadLine) {
  const warnings: string[] = [];
  if (model.provider !== "deepseek") return { model, warnings };
  const factor = windowFactor(model.id, model);
  if (!factor) {
    warnings.push(
      "DeepSeek pricing window unknown. Using the supplied quote unchanged.",
    );
    return { model, warnings };
  }
  const peak = w.deepseekPeakShare ?? (factor === 2 ? 1 : 0);
  const scale = (1 + peak) / factor;
  warnings.push(
    `DeepSeek estimate assumes ${Math.round(peak * 100)}% peak traffic. Peak token rates are twice off-peak rates.`,
  );
  return {
    model: {
      ...model,
      inputPrice: model.inputPrice * scale,
      outputPrice: model.outputPrice * scale,
      cacheReadPrice: (model.cacheReadPrice ?? 0) * scale,
    },
    warnings,
  };
}
