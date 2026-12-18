"use client";
import { loadPrices } from "@/lib/live-pricing";

import { useEffect, useState } from "react";

import {
  Plus,
  Trash2,
  ArrowRight,
  TrendingDown,
  Wallet,
  Sparkles,
  ChartColumn,
  CheckCircle2,
  Info,
} from "lucide-react";

import { getModelsByProvider } from "@/data/models";

import type { Provider } from "@/types/model";

import {
  workloadSchema,
  type WorkloadLine,
} from "@/lib/workload-schema";

import {
  generateReport,
  type OptimizationReport,
} from "@/lib/report-engine";

const DEFAULT_WORKLOAD: WorkloadLine = {
  provider: "openai",
  modelId: "gpt-6.2-sol",
  requestsPerMonth: 100000,
  inputTokens: 1000,
  outputTokens: 500,
  taskType: "chat",
  qualityRequirement: "balanced",
  repeatedPrefixShare: 0,
  batchEligibleShare: 0,
};

const PROVIDERS: Record<Provider, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google Gemini",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  together: "Together AI",
};

const FIELD =
  "mt-2 w-full rounded-xl border border-white/10 " +
  "bg-[#0b1017] px-4 py-3 text-white outline-none " +
  "transition focus:border-emerald-400";

const STORAGE_KEY = "tokenpilot-workloads";

const currency = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(value);

type WorkloadRow = {
  id: string;
  value: WorkloadLine;
};

export default function WorkloadForm() {
  const [rows, setRows] = useState<WorkloadRow[]>([
    {
      id: "initial",
      value: DEFAULT_WORKLOAD,
    },
  ]);

  const [loaded, setLoaded] = useState(false);

  const [report, setReport] =
    useState<OptimizationReport | null>(null);

  const [error, setError] = useState("");
  const [priceStatus, setPriceStatus] = useState("");
  const [calculating, setCalculating] = useState(false);

  // Restore saved workloads

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);

        if (saved) {
          const result = workloadSchema.safeParse(
            JSON.parse(saved)
          );

          if (result.success) {
            setRows(
              result.data.map((value, index) => ({
                id: `restored-${index}`,
                value,
              }))
            );
          }
        }
      } catch {
        // Ignore invalid saved data.
      }

      setLoaded(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  // Save workload changes

  useEffect(() => {
    if (!loaded) return;

    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(rows.map((row) => row.value))
      );
    } catch {
      // The calculator can work without local storage.
    }
  }, [rows, loaded]);

  function updateRow(
    id: string,
    changes: Partial<WorkloadLine>
  ) {
    setRows((previous) =>
      previous.map((row) =>
        row.id === id
          ? {
              ...row,
              value: {
                ...row.value,
                ...changes,
              },
            }
          : row
      )
    );

    setReport(null);
    setError("");
  }

  function addRow() {
    if (rows.length >= 20) return;

    setRows((previous) => [
      ...previous,
      {
        id: crypto.randomUUID(),
        value: { ...DEFAULT_WORKLOAD },
      },
    ]);

    setReport(null);
    setError("");
  }

  function removeRow(id: string) {
    if (rows.length <= 1) return;

    setRows((previous) =>
      previous.filter((row) => row.id !== id)
    );

    setReport(null);
    setError("");
  }

  async function calculate() {
    if (calculating) return;
    setCalculating(true);
    try {
      const workloads = rows.map((row) => row.value);

      const validation = workloadSchema.safeParse(workloads);

      if (!validation.success) {
        setError(
          validation.error.issues[0]?.message ??
            "Please check your workload values."
        );

        setReport(null);
        return;
      }

      const snapshot = await loadPrices();
      const result = generateReport(validation.data, snapshot.models);
      setPriceStatus(snapshot.status);

      setReport(result);
      setError("");

      window.requestAnimationFrame(() => {
        document.getElementById("results")?.scrollIntoView({
          behavior: window.matchMedia(
            "(prefers-reduced-motion: reduce)"
          ).matches
            ? "auto"
            : "smooth",
          block: "start",
        });
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to calculate your workload."
      );

      setReport(null);
    } finally {
      setCalculating(false);
    }
  }

  return (
    <div className="space-y-8">

      {/* WORKLOAD FORM */}

      <div className="rounded-3xl border border-white/10 bg-[#111822] p-5 sm:p-8">

        <div className="mb-8">

          <h2 className="text-2xl font-bold text-white">
            Configure your workload
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            Enter your current API usage to discover
            potential cost savings.
          </p>

        </div>

        <form aria-busy={calculating} onSubmit={(event) => {
            event.preventDefault();
            calculate();
          }}
          className="space-y-6"
        >

          <fieldset disabled={calculating || !loaded} className="min-w-0 space-y-6">
          {rows.map(({ id, value }, index) => (

            <div
              key={id}
              className="rounded-2xl border border-white/10 bg-white/[0.015] p-5 sm:p-6"
            >

              <div className="mb-6 flex items-center justify-between">

                <h3 className="font-semibold text-white">
                  Workload {index + 1}
                </h3>

                <button
                  type="button"
                  aria-label={`Remove workload ${index + 1}`}
                  disabled={rows.length === 1}
                  onClick={() => removeRow(id)}
                  className="rounded-lg p-2 text-slate-400 transition hover:bg-red-500/10 hover:text-red-400 disabled:opacity-25"
                >
                  <Trash2 size={18} />
                </button>

              </div>

              <div className="grid gap-5 md:grid-cols-2">

                {/* PROVIDER */}

                <label className="text-sm text-slate-300">

                  Provider

                  <select
                    className={FIELD}
                    value={value.provider}
                    onChange={(event) => {
                      const provider =
                        event.target.value as Provider;

                      const models =
                        getModelsByProvider(provider);

                      if (!models.length) return;

                      updateRow(id, {
                        provider,
                        modelId: models[0].id,
                      });
                    }}
                  >

                    {Object.entries(PROVIDERS).map(
                      ([key, name]) => (
                        <option key={key} value={key}>
                          {name}
                        </option>
                      )
                    )}

                  </select>

                </label>

                {/* MODEL */}

                <label className="text-sm text-slate-300">

                  Current model

                  <select
                    className={FIELD}
                    value={value.modelId}
                    onChange={(event) =>
                      updateRow(id, {
                        modelId: event.target.value,
                      })
                    }
                  >

                    {getModelsByProvider(
                      value.provider
                    ).map((model) => (

                      <option
                        key={model.id}
                        value={model.id}
                      >
                        {model.name}
                      </option>

                    ))}

                  </select>

                </label>

                {/* NUMERIC INPUTS */}

                {([
                  ["requestsPerMonth", "Monthly requests"],
                  ["inputTokens", "Input tokens per request"],
                  ["outputTokens", "Output tokens per request"],
                ] as const).map(([field, label]) => (

                  <label
                    key={field}
                    className="text-sm text-slate-300"
                  >

                    {label}

                    <input
                      type="number"
                      className={FIELD}
                      min={0}
                      max={
                        field === "requestsPerMonth"
                          ? 1000000000
                          : 1000000
                      }
                      step={1}
                      required
                      value={value[field]}
                      onChange={(event) =>
                        updateRow(id, {
                          [field]: Number(
                            event.target.value
                          ),
                        })
                      }
                    />

                  </label>

                ))}

                {/* TASK TYPE */}

                <label className="text-sm text-slate-300">

                  Task type

                  <select
                    className={FIELD}
                    value={value.taskType}
                    onChange={(event) =>
                      updateRow(id, {
                        taskType:
                          event.target.value as WorkloadLine["taskType"],
                      })
                    }
                  >

                    <option value="chat">
                      Chat assistant
                    </option>

                    <option value="classification">
                      Classification / Extraction
                    </option>

                    <option value="summarization">
                      Summarization
                    </option>

                    <option value="code-generation">
                      Code generation
                    </option>

                    <option value="rag">
                      RAG / Q&A
                    </option>

                    <option value="agentic">
                      Agentic workflows
                    </option>

                  </select>

                </label>

                {/* QUALITY */}

                <label className="text-sm text-slate-300 md:col-span-2">

                  Quality requirement

                  <select
                    className={FIELD}
                    value={value.qualityRequirement}
                    onChange={(event) =>
                      updateRow(id, {
                        qualityRequirement:
                          event.target.value as WorkloadLine["qualityRequirement"],
                      })
                    }
                  >

                    <option value="frontier">
                      Must stay frontier
                    </option>

                    <option value="balanced">
                      Good enough is fine
                    </option>

                    <option value="budget">
                      Cheapest that works
                    </option>

                  </select>

                </label>

                {/* SLIDERS */}

                {([
                  [
                    "repeatedPrefixShare",
                    "Repeated prompt prefix",
                    "How much of your input stays identical across requests?",
                  ],
                  [
                    "batchEligibleShare",
                    "Batch eligible requests",
                    "How many requests can wait up to 24 hours?",
                  ],
                ] as const).map(
                  ([field, label, description]) => (

                    <label
                      key={field}
                      className="text-sm text-slate-300"
                    >

                      <span className="flex items-center justify-between">

                        {label}

                        <strong className="text-emerald-400">
                          {Math.round(value[field] * 100)}%
                        </strong>

                      </span>

                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        className="mt-5 w-full cursor-pointer accent-emerald-400"
                        value={Math.round(value[field] * 100)}
                        onChange={(event) =>
                          updateRow(id, {
                            [field]:
                              Number(event.target.value) /
                              100,
                          })
                        }
                      />

                      <span className="mt-2 block text-xs text-slate-400">
                        {description}
                      </span>

                    </label>

                  )
                )}

              </div>

            </div>

          ))}

          {/* ACTION BUTTONS */}

          <div className="flex flex-wrap gap-3">

            <button
              type="button"
              onClick={addRow}
              disabled={rows.length >= 20}
              className="flex items-center gap-2 rounded-xl border border-white/15 px-5 py-3 text-white transition hover:bg-white/5 disabled:opacity-40"
            >
              <Plus size={18} />
              Add workload
            </button>

            <button
              type="submit"
              className="flex items-center gap-2 rounded-xl bg-emerald-400 px-7 py-3 font-semibold text-slate-950 transition hover:bg-emerald-300"
            >
              <Sparkles size={18} />
              {calculating ? "Loading prices…" : "Calculate savings"}
            </button>

          </div>

        </fieldset>
      </form>

        {error && (
          <p
            role="alert"
            className="mt-5 rounded-xl border border-red-400/20 bg-red-500/10 p-4 text-red-300"
          >
            {error}
          </p>
        )}

      </div>

      {/* RESULTS DASHBOARD */}

      {report && (

        <section
          id="results"
          aria-live="polite"
          className="scroll-mt-8 space-y-6"
        >

          <div className="flex flex-wrap items-center justify-between gap-4">

            <div>

              <h2 className="text-3xl font-bold text-white">
                Your optimization report</h2>
              <p className="mt-2 text-sm text-slate-300">{priceStatus}</p>

              <p className="mt-2 text-sm text-slate-400">
                Based on {report.lines.length} workload
                {report.lines.length > 1 ? "s" : ""}
              </p>

            </div>

            <div className="flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-4 py-2 text-emerald-400">

              <TrendingDown size={18} />

              {report.savingsPercentage.toFixed(2)}% potential
              savings

            </div>

          </div>

          {/* SUMMARY CARDS */}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

            <div className="rounded-2xl border border-white/10 bg-[#111822] p-5">

              <Wallet
                size={22}
                className="mb-5 text-slate-400"
              />

              <p className="text-sm text-slate-400">
                Current monthly cost
              </p>

              <h3 className="mt-2 break-words text-2xl font-bold text-white">
                {currency(report.currentMonthlyCost)}
              </h3>

            </div>

            <div className="rounded-2xl border border-white/10 bg-[#111822] p-5">

              <ChartColumn
                size={22}
                className="mb-5 text-blue-400"
              />

              <p className="text-sm text-slate-400">
                Optimized monthly cost
              </p>

              <h3 className="mt-2 break-words text-2xl font-bold text-blue-400">
                {currency(report.optimizedMonthlyCost)}
              </h3>

            </div>

            <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-5">

              <TrendingDown
                size={22}
                className="mb-5 text-emerald-400"
              />

              <p className="text-sm text-slate-400">
                Monthly savings
              </p>

              <h3 className="mt-2 break-words text-2xl font-bold text-emerald-400">
                {currency(report.monthlySavings)}
              </h3>

            </div>

            <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-5">

              <Sparkles
                size={22}
                className="mb-5 text-emerald-400"
              />

              <p className="text-sm text-slate-400">
                Annual savings
              </p>

              <h3 className="mt-2 break-words text-2xl font-bold text-emerald-400">
                {currency(report.annualSavings)}
              </h3>

            </div>

          </div>

          {/* MODEL RECOMMENDATIONS */}

          {report.lines.map((line, index) => (

            <div
              key={rows[index]?.id ?? index}
              className="rounded-3xl border border-white/10 bg-[#111822] p-5 sm:p-8"
            >

              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">

                <h3 className="text-xl font-semibold text-white">
                  Workload {index + 1} recommendation
                </h3>

                <span className="rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-medium text-emerald-400">

                  {line.strategy === "switch"
                    ? "Model switching"
                    : line.strategy === "route"
                    ? "Smart routing"
                    : "Keep current model"}

                </span>

              </div>

              {/* BEFORE AND AFTER */}

              <div className="grid items-center gap-5 md:grid-cols-[1fr_auto_1fr]">

                <div className="rounded-2xl border border-white/10 bg-[#0b1017] p-6">

                  <p className="text-sm text-slate-400">
                    Current model
                  </p>

                  <h4 className="mt-3 text-xl font-semibold text-white">
                    {line.currentModel}
                  </h4>

                  <p className="mt-3 text-2xl font-bold text-slate-300">
                    {currency(line.currentMonthlyCost)}
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    Per month
                  </p>

                </div>

                <ArrowRight
                  size={26}
                  className="mx-auto rotate-90 text-emerald-400 md:rotate-0"
                />

                <div className="rounded-2xl border border-emerald-400/30 bg-emerald-400/5 p-6">

                  <div className="flex items-center gap-2 text-sm text-emerald-400">

                    <CheckCircle2 size={16} />
                    Recommended model

                  </div>

                  <h4 className="mt-3 text-xl font-semibold text-emerald-400">
                    {line.recommendedModel}
                  </h4>

                  <p className="mt-3 text-2xl font-bold text-emerald-400">
                    {currency(line.optimizedMonthlyCost)}
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    Estimated per month
                  </p>

                </div>

              </div>

              {/* REASON */}

              <div className="mt-5 rounded-xl bg-white/[0.03] p-4">

                <div className="flex items-center gap-2 font-medium text-white">
                  <Info size={17} />
                  Why this recommendation?
                </div>

                <p className="mt-2 text-sm leading-relaxed text-slate-300">
                  {line.reason}
                </p>

              </div>

              <div className="mt-5 flex flex-wrap justify-between gap-3">

                <p className="text-slate-400">
                  Estimated monthly savings
                </p>

                <p className="font-semibold text-emerald-400">
                  {currency(line.monthlySavings)}
                </p>

              </div>

              {/* TOP THREE MODELS */}

              <div className="mt-8 border-t border-white/10 pt-6">

                <h4 className="mb-4 text-lg font-semibold text-white">
                  Top model options
                </h4>

                {line.recommendations.length > 0 ? (

                  <div className="overflow-x-auto">

                    <table className="w-full min-w-[650px] text-left text-sm">

                      <thead>

                        <tr className="border-b border-white/10 text-slate-400">

                          <th className="py-4 pr-4 font-medium">
                            Model
                          </th>

                          <th className="py-4 pr-4 font-medium">
                            Provider
                          </th>

                          <th className="py-4 pr-4 font-medium">
                            Quality tier
                          </th>

                          <th className="py-4 pr-4 font-medium">
                            Monthly cost
                          </th>

                          <th className="py-4 font-medium">
                            Source
                          </th>

                        </tr>

                      </thead>

                      <tbody>

                        {line.recommendations.map(
                          (model) => (

                            <tr
                              key={model.modelId}
                              className="border-b border-white/5 transition hover:bg-white/[0.03]"
                            >

                              <td className="py-4 pr-4 font-medium text-white">
                                {model.modelName}
                              </td>

                              <td className="py-4 pr-4 text-slate-300">
                                {PROVIDERS[model.provider]}
                              </td>

                              <td className="py-4 pr-4">

                                <span className="rounded-lg bg-blue-400/10 px-3 py-1 text-xs text-blue-300">

                                  {model.qualityTier === 3
                                    ? "Frontier"
                                    : model.qualityTier === 2
                                    ? "Balanced"
                                    : "Basic"}

                                </span>

                              </td>

                              <td className="py-4 pr-4 font-semibold text-emerald-400">
                                {currency(
                                  model.optimizedMonthlyCost
                                )}
                              </td>

                              <td className="py-4">

                                <a
                                  href={model.source}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-blue-400 hover:underline"
                                >
                                  View source
                                </a>

                              </td>

                            </tr>

                          )
                        )}

                      </tbody>

                    </table>

                  </div>

                ) : (

                  <p className="text-sm text-slate-400">
                    No verified alternative is available
                    for this workload size.
                  </p>

                )}

              </div>

              {/* PROVIDER WARNINGS */}

              {line.warnings.length > 0 && (

                <div className="mt-5 rounded-xl border border-amber-400/20 bg-amber-400/5 p-4">

                  {Array.from(new Set(line.warnings)).map(
                    (warning) => (

                      <p
                        key={warning}
                        className="text-sm text-amber-300"
                      >
                        {warning}
                      </p>

                    )
                  )}

                </div>

              )}

            </div>

          ))}

          {/* SAVINGS BREAKDOWN CHART */}

          <div className="rounded-3xl border border-white/10 bg-[#111822] p-5 sm:p-8">

            <div className="mb-7 flex items-center gap-3">

              <ChartColumn className="text-emerald-400" />

              <h3 className="text-xl font-semibold text-white">
                Where your savings come from
              </h3>

            </div>

            <div className="space-y-6">

              {[
                {
                  label: "Model switching",
                  value: report.savingsBreakdown.modelSwitch,
                  color: "bg-emerald-400",
                },
                {
                  label: "Prompt caching",
                  value: report.savingsBreakdown.caching,
                  color: "bg-blue-400",
                },
                {
                  label: "Batch processing",
                  value: report.savingsBreakdown.batch,
                  color: "bg-violet-400",
                },
                {
                  label: "Smart routing",
                  value: report.savingsBreakdown.routing,
                  color: "bg-amber-400",
                },
              ].map((item) => {

                const percentage =
                  report.monthlySavings > 0
                    ? (item.value /
                        report.monthlySavings) *
                      100
                    : 0;

                return (

                  <div key={item.label}>

                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">

                      <span className="text-sm text-slate-300">
                        {item.label}
                      </span>

                      <span className="text-sm font-semibold text-white">

                        {currency(item.value)}

                        <span className="ml-2 font-normal text-slate-400">
                          ({percentage.toFixed(2)}%)
                        </span>

                      </span>

                    </div>

                    <div className="h-3 overflow-hidden rounded-full bg-white/5">

                      <div
                        className={`h-full rounded-full ${item.color} transition-all duration-700 motion-reduce:transition-none`}
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(0, percentage)
                          )}%`,
                        }}
                      />

                    </div>

                  </div>

                );
              })}

            </div>

            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">

              <span className="text-slate-300">
                Total monthly savings
              </span>

              <strong className="text-xl text-emerald-400">
                {currency(report.monthlySavings)}
              </strong>

            </div>

          </div>

          {/* METERLINE DISCOUNT */}

          <div className="rounded-3xl border border-emerald-400/20 bg-gradient-to-br from-emerald-400/10 to-transparent p-6 sm:p-8">

            <div className="flex items-center gap-3">

              <Sparkles className="text-emerald-400" />

              <h3 className="text-xl font-semibold text-white">
                Committed capacity with Meterline
              </h3>

            </div>

            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Explore the potential impact of an additional
              20% committed-capacity discount on your
              optimized monthly spend.
            </p>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">

              <div>

                <p className="text-sm text-slate-400">
                  Additional monthly savings
                </p>

                <p className="mt-2 text-2xl font-bold text-emerald-400">
                  {currency(report.committedSavings)}
                </p>

              </div>

              <div>

                <p className="text-sm text-slate-400">
                  Monthly cost with commitment
                </p>

                <p className="mt-2 text-2xl font-bold text-white">
                  {currency(report.costWithCommitment)}
                </p>

              </div>

            </div>

            <p className="mt-5 text-xs text-slate-400">
              Illustrative discount assumption. Actual contract
              pricing and eligibility may vary.
            </p>

          </div>

          {/* LOW SAVINGS MESSAGE */}

          {report.leadType === "low-savings" && (

            <div className="rounded-2xl border border-blue-400/20 bg-blue-400/5 p-6">

              <h3 className="font-semibold text-blue-300">
                Your workload is already relatively efficient.
              </h3>

              <p className="mt-2 text-sm text-slate-300">
                Estimated savings are below $50 per month.
                Switching models may not justify the migration
                effort.
              </p>

            </div>

          )}

          {/* HIGH SAVINGS MESSAGE */}

          {report.leadType === "high-savings" && (

            <div className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-6">

              <h3 className="text-xl font-semibold text-emerald-400">
                Significant savings opportunity
              </h3>

              <p className="mt-2 text-sm text-slate-300">
                Your estimated savings exceed $1,000 per month.
                Meterline can help evaluate committed capacity
                and workload routing opportunities.
              </p>

            </div>

          )}

          {/* ASSUMPTIONS */}

          <details className="rounded-2xl border border-white/10 bg-[#111822] p-5">

            <summary className="cursor-pointer font-medium text-white">
              How are these savings calculated?
            </summary>

            <ul className="mt-5 list-disc space-y-3 pl-5 text-sm leading-relaxed text-slate-400">

              <li>
                Current cost uses the selected model&apos;s
                standard input and output token prices.
              </li>

              <li>
                Recommendations use estimated task-specific
                quality tiers.
              </li>

              <li>
                Prompt caching assumes an 80% cache hit rate
                where eligible.
              </li>

              <li>
                Batch processing assumes a 50% discount
                on supported workloads.
              </li>

              <li>
                Routing assumes 30% of eligible requests
                can be handled by a smaller model.
              </li>

              <li>
                Model switching and routing are evaluated
                as separate strategies to avoid double-counting.
              </li>

              <li>
                Annual savings assume unchanged monthly usage
                and pricing for 12 months.
              </li>

            </ul>

          </details>

          <p className="text-center text-xs leading-relaxed text-slate-400">
            All values are estimates based on published pricing
            and workload assumptions. Validate model quality
            with representative prompts before migration.
          </p>

        </section>

      )}

    </div>
  );
}