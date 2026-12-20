import { workloadSchema } from "./workload-schema";

/** Keep validation and calculation separate from the origin of a workload. */
export function validateWorkloadDraft(input: unknown) {
  const result = workloadSchema.safeParse(input);
  if (result.success) return { success: true as const, workloads: result.data };

  const issue = result.error.issues[0];
  const index = issue?.path[0];
  const field = issue?.path[1];
  const label = typeof field === "string"
    ? field.replace(/([A-Z])/g, " $1").toLowerCase()
    : "";
  const location = typeof index === "number"
    ? `Workload ${index + 1}${label ? ` — ${label}` : ""}: `
    : "";
  return {
    success: false as const,
    message: location + (issue?.message ?? "Check your workload values."),
  };
}

/** Preserve exact custom proportions, including those supplied by saved drafts. */
export function percentageOptions(current: number | undefined, presets: readonly number[]) {
  const fractions = presets.map((value) => value / 100);
  if (current !== undefined && Number.isFinite(current) && current >= 0 && current <= 1) {
    fractions.push(current);
  }
  return Array.from(new Set(fractions)).sort((a, b) => a - b);
}

export function percentageLabel(fraction: number) {
  return new Intl.NumberFormat("en-US", {
    style: "percent",
    maximumFractionDigits: 4,
  }).format(fraction);
}
