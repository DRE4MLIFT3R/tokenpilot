"use client";

import { useState } from "react";
import { ArrowDown, MessageCircle, Sparkles } from "lucide-react";
import { WorkloadEditor } from "./workload-editor";
import {
  validateIntakeResponse,
  type IntakeResponse,
} from "../lib/ai/intake-schema";
import type { WorkloadLine } from "../lib/workload-schema";
import { validateWorkloadDraft } from "../lib/workload-review";
import { intakeExample } from "../lib/ai/intake-examples";
import type { Provider } from "../types/model";

type Props = {
  providers: Record<Provider, string>;
  disabled: boolean;
  apply: (lines: WorkloadLine[]) => void;
};

type ConversationTurn = {
  role: "user" | "assistant";
  content: string;
};

const MANUAL_FALLBACK =
  "If AI extraction doesn't work for any reason, please use the Manual Workload Form below to enter your workload details.";

const FALLBACK_ACTION =
  "We couldn't process your description right now. You can continue using TokenPilot without AI assistance.";

function goToManualForm() {
  document.getElementById("manual-workload-form")?.scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth",
    block: "start",
  });
}

export function IntakePanel({ providers, disabled, apply }: Props) {
  const [description, write] = useState("");
  const [draft, setDraft] = useState<IntakeResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [conversation, setConversation] = useState<ConversationTurn[]>([]);
  const [reply, setReply] = useState("");
  const [clarificationCount, setClarificationCount] = useState(0);

  function clearAssistantState() {
    setDraft(null);
    setConversation([]);
    setReply("");
    setClarificationCount(0);
    setMessage("");
  }

  function showManualFallback(reason: string) {
    setDraft(null);
    setConversation([]);
    setReply("");
    setMessage(`${reason} ${MANUAL_FALLBACK}`);
  }

  function review(data: unknown, example = false) {
    const parsed = validateIntakeResponse(data);

    if (!parsed.success || parsed.data.workloads.length === 0) {
      showManualFallback(
        "No complete workload could be prepared from this example.",
      );
      return;
    }

    setDraft(parsed.data);
    setConversation([]);
    setReply("");
    setMessage(
      example
        ? "Example only — no AI request was made. Review the workloads and assumptions before applying."
        : "Your workload draft is ready. Review the extracted fields and assumptions before applying.",
    );
  }

  async function requestExtraction(
    turns: ConversationTurn[],
    questionsAsked: number,
  ) {
    setBusy(true);
    setMessage("");

    try {
      const transcript = turns
        .map((turn) => `${turn.role === "user" ? "User" : "TokenPilot"}: ${turn.content}`)
        .join("\n\n");

      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: transcript }),
        signal: AbortSignal.timeout(28000),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || result?.success !== true) {
        const serverMessage =
          typeof result?.message === "string" ? result.message : FALLBACK_ACTION;
        showManualFallback(`${serverMessage} ${FALLBACK_ACTION}`);
        return;
      }

      const parsed = validateIntakeResponse(result.data);
      if (!parsed.success) {
        showManualFallback(
          `The AI returned information TokenPilot couldn't safely validate. ${FALLBACK_ACTION}`,
        );
        return;
      }

      const data = parsed.data;

      if (data.workloads.length === 0 && data.clarifyingQuestions.length > 0) {
        if (questionsAsked >= 3) {
          showManualFallback(
            `We still need more information to prepare a reliable workload. ${FALLBACK_ACTION}`,
          );
          return;
        }

        const question = data.clarifyingQuestions[0];
        setConversation([
          ...turns,
          { role: "assistant", content: question },
        ]);
        setClarificationCount(questionsAsked + 1);
        setDraft(null);
        setMessage("A quick question before we prepare your workload. A rough answer is perfectly fine.");
        return;
      }

      if (data.workloads.length === 0) {
        showManualFallback(
          `${data.warnings[0] || "We couldn't identify a workload from that description."} ${FALLBACK_ACTION}`,
        );
        return;
      }

      setDraft(data);
      setConversation([]);
      setReply("");
      setMessage(
        "Your workload draft is ready. Review the extracted fields and assumptions before applying.",
      );
    } catch {
      showManualFallback(
        `AI extraction is temporarily unavailable. ${FALLBACK_ACTION}`,
      );
    } finally {
      setBusy(false);
    }
  }

  function analyze() {
    const trimmed = description.trim();
    if (trimmed.length < 10) {
      setMessage("Tell us a little about what your AI application does.");
      return;
    }

    setDraft(null);
    setReply("");
    setClarificationCount(0);
    const turns: ConversationTurn[] = [
      { role: "user", content: trimmed },
    ];
    setConversation(turns);
    void requestExtraction(turns, 0);
  }

  function sendReply(content: string) {
    const trimmed = content.trim();
    if (!trimmed || busy) return;

    const turns: ConversationTurn[] = [
      ...conversation,
      { role: "user", content: trimmed },
    ];
    setConversation(turns);
    setReply("");
    void requestExtraction(turns, clarificationCount);
  }

  return (
    <div className="space-y-4" id="tp-intake-panel">
      <fieldset
        disabled={disabled || busy}
        className="min-w-0 space-y-5 rounded-3xl border border-emerald-300/20 bg-[#101d24] p-5 text-slate-200 sm:p-7"
      >
        <div className="space-y-2">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-emerald-300">
            <Sparkles size={16} /> AI workload assistant
          </p>
          <label
            htmlFor="tp-description"
            className="block text-2xl font-semibold text-white"
          >
            Tell us what you&apos;re building.
          </label>
          <p className="max-w-3xl text-sm leading-relaxed text-slate-300">
            Describe how your business or app uses AI in your own words.
            No need to know model names, token counts, or technical settings.
            We will estimate missing details, explain our assumptions, and let
            you review everything before calculating costs. Your description
            is sent to Gemini for extraction, so leave out passwords, API
            keys, personal data, and confidential customer information.
          </p>
        </div>

        <div className="space-y-2">
          <textarea
            id="tp-description"
            rows={5}
            maxLength={4000}
            className="w-full resize-y rounded-xl border border-white/15 bg-[#09131b] p-4 leading-relaxed text-white placeholder:text-slate-500 focus:outline-2 focus:outline-emerald-300"
            placeholder="For example: I run an online store and use an AI chatbot to answer customer questions, track orders and handle returns. Around 5,000 customers use it each month. I don't know the exact token usage."
            value={description}
            onChange={(event) => {
              write(event.target.value);
              clearAssistantState();
            }}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>Everyday language is fine. Approximate numbers are useful.</span>
            <span>{description.length}/4000</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={description.trim().length < 10}
            onClick={analyze}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-300 px-5 py-3 font-semibold text-slate-950 transition hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Sparkles size={17} />
            {busy ? "Understanding your workload…" : "Understand my workload"}
          </button>
          <button
            type="button"
            className="text-sm text-emerald-300 underline underline-offset-4"
            onClick={() => review(intakeExample(), true)}
          >
            Try an example
          </button>
          <button
            type="button"
            className="text-sm text-emerald-300 underline underline-offset-4"
            onClick={() => review(intakeExample("multiple"), true)}
          >
            See multiple workloads
          </button>
        </div>

        {busy && (
          <p className="flex items-center gap-2 text-sm text-emerald-200" role="status">
            <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-emerald-300" />
            Understanding your description and preparing your workload…
          </p>
        )}

        {message && (
          <p className="rounded-xl border border-white/10 bg-[#09131b] p-3 text-sm leading-relaxed text-slate-200" role="status" aria-live="polite">
            {message}
          </p>
        )}

        {conversation.length > 1 && !draft && (
          <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0b151e] p-4" aria-live="polite">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <MessageCircle size={17} className="text-emerald-300" />
              A quick conversation
            </div>
            {conversation.map((turn, index) => (
              <div
                key={`${turn.role}-${index}`}
                className={
                  turn.role === "assistant"
                    ? "max-w-3xl rounded-xl border border-emerald-300/15 bg-emerald-300/5 p-3 text-sm leading-relaxed text-emerald-100"
                    : "ml-auto max-w-3xl rounded-xl bg-white/5 p-3 text-sm leading-relaxed text-slate-200"
                }
              >
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  {turn.role === "assistant" ? "TokenPilot" : "You"}
                </p>
                {turn.content}
              </div>
            ))}
            <label htmlFor="tp-follow-up" className="block text-sm font-medium text-white">
              Your reply
            </label>
            <textarea
              id="tp-follow-up"
              rows={2}
              maxLength={1000}
              value={reply}
              onChange={(event) => setReply(event.target.value)}
              placeholder="Type a quick answer. A rough estimate is fine."
              className="w-full rounded-xl border border-white/15 bg-[#09131b] p-3 text-sm text-white placeholder:text-slate-500 focus:outline-2 focus:outline-emerald-300"
            />
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={!reply.trim()}
                onClick={() => sendReply(reply)}
                className="rounded-lg bg-emerald-300 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50"
              >
                Send answer
              </button>
              <button
                type="button"
                onClick={() =>
                  sendReply("I don't know. Please make a reasonable, clearly labelled estimate for the missing details so I can review and edit it.")
                }
                className="rounded-lg border border-white/15 px-4 py-2 text-sm text-slate-200 hover:bg-white/5"
              >
                I don&apos;t know — estimate for me
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Question {clarificationCount} of 3. You can answer approximately or ask TokenPilot to make a clearly labelled estimate.
            </p>
          </div>
        )}

        {draft && (
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-semibold text-white">
                Review your workload ({draft.workloads.length})
              </h3>
              <p className="text-sm text-slate-300">
                Check the values and assumptions. Nothing is sent to the cost
                calculator until you apply this draft.
              </p>
            </div>

            {draft.warnings.map((warning, index) => (
              <p className="rounded-lg border border-amber-300/20 bg-amber-300/5 p-3 text-sm text-amber-100" key={index}>
                {warning}
              </p>
            ))}

            {draft.workloads.map((line, index) => (
              <div key={index} className="tp-config space-y-3">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-amber-200">
                    AI-estimated fields:{" "}
                    {line.inferredFields
                      .map((field) =>
                        field.replace(/[A-Z]/g, (character) =>
                          ` ${character.toLowerCase()}`,
                        ),
                      )
                      .join(", ") || "None — values came from your description"}
                  </p>
                  {line.assumptions.length > 0 && (
                    <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
                      {line.assumptions.map((assumption, assumptionIndex) => (
                        <li key={assumptionIndex}>{assumption}</li>
                      ))}
                    </ul>
                  )}
                </div>
                <WorkloadEditor
                  index={index}
                  providers={providers}
                  value={line.workload}
                  change={(changes) =>
                    setDraft((current) =>
                      current
                        ? {
                            ...current,
                            workloads: current.workloads.map((item, itemIndex) =>
                              itemIndex === index
                                ? {
                                    ...item,
                                    workload: { ...item.workload, ...changes },
                                  }
                                : item,
                            ),
                          }
                        : current,
                    )
                  }
                />
              </div>
            ))}

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                className="rounded-xl bg-emerald-300 px-5 py-3 font-semibold text-slate-950"
                onClick={() => {
                  const validation = validateWorkloadDraft(
                    draft.workloads.map((line) => line.workload),
                  );
                  if (!validation.success) {
                    setMessage(validation.message);
                    return;
                  }
                  apply(validation.workloads);
                  setDraft(null);
                  setMessage("Workload form updated. Select Calculate savings when you're ready.");
                }}
              >
                Apply workload draft
              </button>
              <button
                type="button"
                className="rounded-xl border border-white/15 px-5 py-3 text-sm text-slate-200 hover:bg-white/5"
                onClick={() => setDraft(null)}
              >
                Discard draft
              </button>
            </div>
          </div>
        )}
      </fieldset>

      <div className="flex flex-col gap-3 rounded-2xl border border-sky-300/20 bg-sky-300/5 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-sky-100">
            AI not working? You can still use TokenPilot.
          </p>
          <p className="text-sm leading-relaxed text-slate-300">
            {MANUAL_FALLBACK}
          </p>
        </div>
        <button
          type="button"
          onClick={goToManualForm}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-sky-200/30 px-4 py-3 text-sm font-semibold text-sky-100 transition hover:bg-sky-200/10"
        >
          <ArrowDown size={16} />
          Use Manual Workload Form
        </button>
      </div>
    </div>
  );
}
