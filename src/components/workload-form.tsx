"use client";
import { IntakePanel } from "./intake-panel";
import { ReportShare } from "./report-share";
import { WorkloadRecommendation } from "./workload-recommendation";
import { loadPrices } from "@/lib/live-pricing";

import { useEffect, useRef, useState } from "react";
import { validateWorkloadDraft } from "@/lib/workload-review";

import {
  Plus,

  TrendingDown,
  Wallet,
  Sparkles,
  ChartColumn,


} from "lucide-react";

import { WorkloadEditor } from "./workload-editor";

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
  const nextRowId = useRef(0);
  const newRowId = () => `row-${++nextRowId.current}`;

  const [report, setReport] =
    useState<OptimizationReport | null>(null);

  const [error, setError] = useState("");
  const [reportRevision, setReportRevision] = useState(0);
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
      const current = workloadSchema.safeParse(rows.map((row) => row.value));
      if (current.success) localStorage.setItem(STORAGE_KEY, JSON.stringify(current.data));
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

    const id = newRowId();
    setRows((previous) => [
      ...previous,
      {
        id,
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

      const validation = validateWorkloadDraft(workloads);

      if (!validation.success) {
        setError(validation.message);

        setReport(null);
        return;
      }

      const snapshot = await loadPrices();
      const result = generateReport(validation.workloads, snapshot.models);
      setPriceStatus(snapshot.status);

      setReport(result);
      setReportRevision((value) => value + 1);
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

      <IntakePanel providers={PROVIDERS} disabled={!loaded || calculating} apply={lines=>{
        setRows(lines.map(value=>({id:newRowId(),value})));
        setReport(null);
        setError("");
      }}/>
      {/* WORKLOAD FORM */}
      <div id="manual-workload-form" className="tp-config scroll-mt-8">
        <h2>Manual Workload Form</h2>
        <p>Enter workload details here whenever you prefer not to use AI intake.</p>
        <p>Enter monthly request volume and average tokens per request.</p>
        <form aria-busy={calculating} onSubmit={event => {
          event.preventDefault();
          calculate();
        }}>
          <fieldset disabled={calculating || !loaded} className="min-w-0 space-y-6">
          {rows.map(({ id, value }, index) => (
            <WorkloadEditor key={id} index={index} value={value} providers={PROVIDERS}
              change={changes=>updateRow(id,changes)}
              remove={rows.length>1 ? ()=>removeRow(id) : undefined} />
          ))}
          <div className="tp-actions">
            <button type="button" onClick={addRow} disabled={rows.length>=20}>
              <Plus size={17}/> Add workload
            </button>
            <button type="submit">
              <Sparkles size={17}/>{calculating ? "Loading prices…" : "Calculate savings"}
            </button>
          </div>
          </fieldset>
        </form>
        {error && <p role="alert">{error}</p>}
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

          <ReportShare key={reportRevision} workloads={rows.map((row) => row.value)} />

          {/* MODEL RECOMMENDATIONS */}
          {report.lines.map((line, index) => (
            <WorkloadRecommendation
              key={rows[index]?.id ?? index}
              line={line}
              index={index}
              providers={PROVIDERS}
            />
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
