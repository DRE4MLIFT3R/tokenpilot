"use client";
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { WorkloadEditor } from "./workload-editor";
import {
  validateIntakeResponse,
  type IntakeResponse,
} from "../lib/ai/intake-schema";
import { workloadSchema, type WorkloadLine } from "../lib/workload-schema";
import type { Provider } from "../types/model";
const sample = {
  workloads: [
    {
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
      inferredFields: [
        "qualityRequirement",
        "repeatedPrefixShare",
        "batchEligibleShare",
      ],
      assumptions: ["Balanced quality, no caching or batch traffic assumed."],
    },
  ],
  warnings: [],
};
type Props = {
  providers: Record<Provider, string>;
  disabled: boolean;
  apply: (lines: WorkloadLine[]) => void;
};
export function IntakePanel({ providers, disabled, apply }: Props) {
  const [description, write] = useState("");
  const [draft, set] = useState<IntakeResponse | null>(null);
  const [busy, wait] = useState(false);
  const [message, say] = useState("");
  function review(data: unknown, example = false) {
    const parsed = validateIntakeResponse(data);
    if (!parsed.success || !parsed.data.workloads.length) {
      say(
        "No usable workloads. Check the model and token counts or enter them below.",
      );
      return;
    }
    set(parsed.data);
    say(
      example
        ? "Example only · 40,000 GPT-6.2 Sol support chats per month with 2,000 input and 500 output tokens each."
        : "Review each workload before replacing the form below.",
    );
  }
  async function analyze() {
    wait(true);
    say("");
    set(null);
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description }),
        signal: AbortSignal.timeout(28000),
      });
      const result = await response.json();
      if (!response.ok || result.success !== true) {
        say(result.message || "Use the manual form below.");
        return;
      }
      review(result.data);
    } catch {
      say("Analysis unavailable. Your manual form is unchanged.");
    } finally {
      wait(false);
    }
  }
  return (
    <fieldset
      disabled={disabled || busy}
      className="min-w-0 space-y-4 rounded-3xl border border-emerald-300/20 bg-[#101d24] p-5 text-slate-200 sm:p-7"
    >
      <label
        htmlFor="tp-description"
        className="flex items-center gap-2 text-xl font-semibold"
      >
        <Sparkles className="text-emerald-300" size={20} /> Describe your
        workload
      </label>
      <p className="text-sm text-slate-300">
        Include the model, monthly volume and average input and output tokens.
        Analysis sends this text to a cloud model when enabled. Leave out
        secrets and personal data.
      </p>
      <textarea
        id="tp-description"
        rows={4}
        maxLength={4000}
        className="w-full rounded-xl border border-white/15 bg-[#09131b] p-4 focus:outline-emerald-300"
        placeholder="We run 40k support chats each month on GPT-6.2 Sol, averaging 2,000 input and 500 output tokens per chat."
        value={description}
        onChange={(e) => {
          write(e.target.value);
          set(null);
          say("");
        }}
      />
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          disabled={description.trim().length < 10}
          onClick={analyze}
          className="rounded-xl bg-emerald-300 px-5 py-3 font-semibold text-slate-950 disabled:opacity-50"
        >
          {busy ? "Analyzing…" : "Analyze workload"}
        </button>
        <button
          type="button"
          className="text-emerald-300 underline"
          onClick={() => review(sample, true)}
        >
          Preview example
        </button>
        <span className="ml-auto text-xs">{description.length}/4000</span>
      </div>
      <p role="status">{message}</p>
      {draft && (
        <>
          {draft.warnings.map((w, i) => (
            <p className="text-amber-200" key={i}>
              {w}
            </p>
          ))}
          {draft.workloads.map((line, i) => (
            <div key={i} className="tp-config space-y-3">
              <p className="text-sm text-amber-200">
                Originally inferred ·{" "}
                {line.inferredFields
                  .map((f) => f.replace(/[A-Z]/g, (c) => " " + c.toLowerCase()))
                  .join(", ") || "None marked"}
              </p>
              <p className="text-sm">{line.assumptions.join(" ")}</p>
              <WorkloadEditor
                index={i}
                providers={providers}
                value={line.workload}
                change={(changes) =>
                  set({
                    ...draft,
                    workloads: draft.workloads.map((l, j) =>
                      i === j
                        ? { ...l, workload: { ...l.workload, ...changes } }
                        : l,
                    ),
                  })
                }
              />
            </div>
          ))}
          <div className="flex flex-wrap gap-4">
            <button
              type="button"
              className="rounded-xl bg-emerald-300 px-5 py-3 font-semibold text-slate-950"
              onClick={() => {
                const lines = workloadSchema.safeParse(
                  draft.workloads.map((l) => l.workload),
                );
                if (!lines.success) {
                  say("Check the draft values.");
                  return;
                }
                apply(lines.data);
                set(null);
                say("Form updated. Select Calculate savings below when ready.");
              }}
            >
              Replace saved workloads
            </button>
            <button
              type="button"
              onClick={() => {
                set(null);
                say("");
              }}
            >
              Discard draft
            </button>
          </div>
        </>
      )}
    </fieldset>
  );
}
