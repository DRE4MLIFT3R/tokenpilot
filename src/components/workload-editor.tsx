import { useId } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  Layers,
  Scale,
  ShieldCheck,
  Leaf,
  Trash2,
  Timer,
  Copy,
} from "lucide-react";
import { getModelsByProvider } from "@/data/models";
import type { WorkloadLine } from "@/lib/workload-schema";
import type { Provider } from "@/types/model";
import { percentageOptions, percentageLabel } from "@/lib/workload-review";
import "./workload-editor.css";

const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 2,
});
type Props = {
  value: WorkloadLine;
  index: number;
  providers: Record<Provider, string>;
  change: (changes: Partial<WorkloadLine>) => void;
  remove?: () => void;
};
export function WorkloadEditor({
  value: v,
  index,
  providers,
  change,
  remove,
}: Props) {
  const qualityGroup = useId();
  const validNumbers = [v.requestsPerMonth, v.inputTokens, v.outputTokens].every((n) => Number.isFinite(n) && n >= 0);
  const input = validNumbers ? v.requestsPerMonth * v.inputTokens : 0;
  const output = validNumbers ? v.requestsPerMonth * v.outputTokens : 0;
  const total = input + output;
  const share = total ? (input / total) * 100 : 0;
  const models = getModelsByProvider(v.provider);
  const choices = [
    ["budget", "Budget", "Lowest viable cost", Leaf],
    ["balanced", "Balanced", "Quality and cost", Scale],
    ["frontier", "Frontier", "Top tier only", ShieldCheck],
  ] as const;
  return (
    <section className="tp-row" aria-label={`Workload ${index + 1}`}>
      <header className="tp-header">
        <Layers size={18} aria-hidden="true" />
        <h3>Workload {index + 1}</h3>
        <span>{models.find((m) => m.id === v.modelId)?.name}</span>
        {remove && (
          <button
            type="button"
            onClick={remove}
            aria-label={`Remove workload ${index + 1}`}
          >
            <Trash2 size={17} />
          </button>
        )}
      </header>
      <div className="tp-layout">
        <div className="tp-main">
          <div className="tp-pair">
            <label>
              Provider
              <span className="tp-select">
                <select
                  value={v.provider}
                  onChange={(e) => {
                    const provider = e.target.value as Provider;
                    const first = getModelsByProvider(provider)[0];
                    if (first) change({ provider, modelId: first.id });
                  }}
                >
                  {Object.entries(providers).map(([key, name]) => (
                    <option key={key} value={key}>
                      {name}
                    </option>
                  ))}
                </select>
                <ChevronDown size={16} />
              </span>
            </label>
            <label>
              Current model
              <span className="tp-select">
                <select
                  value={v.modelId}
                  onChange={(e) => change({ modelId: e.target.value })}
                >
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
                <ChevronDown size={16} />
              </span>
            </label>
          </div>
          <label>
            Task type
            <span className="tp-select">
              <select
                value={v.taskType}
                onChange={(e) =>
                  change({
                    taskType: e.target.value as WorkloadLine["taskType"],
                  })
                }
              >
                <option value="chat">Chat assistant</option>
                <option value="classification">
                  Classification / Extraction
                </option>
                <option value="summarization">Summarization</option>
                <option value="code-generation">Code generation</option>
                <option value="rag">RAG / Q&amp;A</option>
                <option value="agentic">Agentic workflows</option>
              </select>
              <ChevronDown size={16} />
            </span>
          </label>
          <div className="tp-numbers">
            {(
              [
                ["requestsPerMonth", "Monthly requests"],
                ["inputTokens", "Input tokens"],
                ["outputTokens", "Output tokens"],
              ] as const
            ).map(([k, name]) => (
              <label key={k}>
                {name}
                <span className="tp-num">
                  <input
                    aria-label={
                      k === "requestsPerMonth" ? name : name + " per request"
                    }
                    type="number"
                    required
                    min={0}
                    max={k === "requestsPerMonth" ? 1e9 : 1e6}
                    step={1}
                    inputMode="numeric"
                    value={Number.isFinite(v[k]) ? v[k] : ""}
                    placeholder="0"
                    onChange={(e) => change({ [k]: e.currentTarget.valueAsNumber })}
                    onFocus={(e) => e.target.select()}
                  />
                  <small aria-hidden="true">
                    {k === "requestsPerMonth" ? "/ mo" : "/ req"}
                  </small>
                </span>
              </label>
            ))}
          </div>
          <fieldset className="tp-quality">
            <legend>Quality requirement</legend>
            <div>
              {choices.map(([key, title, copy, Icon]) => (
                <label key={key}>
                  <input
                    type="radio"
                    name={qualityGroup}
                    value={key}
                    checked={v.qualityRequirement === key}
                    onChange={() => change({ qualityRequirement: key })}
                  />
                  <span>
                    <Icon size={17} />
                    {title}
                  </span>
                  <small>{copy}</small>
                </label>
              ))}
            </div>
          </fieldset>
          <details className="text-sm text-slate-300">
            <summary className="cursor-pointer font-medium text-emerald-300">
              Pricing and routing assumptions
            </summary>
            <div className="tp-pair mt-4">
              <label>
                DeepSeek peak traffic
                <span className="tp-select">
                  <select
                    value={v.deepseekPeakShare ?? "quoted"}
                    onChange={(e) =>
                      change({
                        deepseekPeakShare:
                          e.target.value === "quoted"
                            ? undefined
                            : Number(e.target.value),
                      })
                    }
                  >
                    <option value="quoted">Use quoted rate</option>
                    {percentageOptions(v.deepseekPeakShare, [0, 10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90, 100]).map(
                      (p) => (
                        <option key={p} value={p}>
                          {percentageLabel(p)} peak
                        </option>
                      ),
                    )}
                  </select>
                  <ChevronDown size={16} />
                </span>
              </label>
              <label>
                Easy requests for routing
                <span className="tp-select">
                  <select
                    value={v.easyRequestShare ?? 0.3}
                    onChange={(e) =>
                      change({ easyRequestShare: Number(e.target.value) })
                    }
                  >
                    {percentageOptions(v.easyRequestShare, [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]).map((p) => (
                      <option key={p} value={p}>
                        {p === 0 ? "Disable routing" : percentageLabel(p) + " easy"}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={16} />
                </span>
              </label>
            </div>
            <small className="mt-3">
              Peak rates apply 01:00–04:00 and 06:00–10:00 UTC on weekdays
              except Chinese public holidays. Use the share of billable traffic
              in those windows. The quoted rate uses a single price window.
            </small>
            <small className="mt-2">
              The default 30% is an example. Use a measured split if possible.
              Routing requires both models to meet your selected quality tier.
            </small>
          </details>
        </div>
        <aside className="tp-side">
          <div className="tp-overview">
            <div>
              <h4>Monthly tokens</h4>
              <strong title={validNumbers ? total.toLocaleString("en-US") : "Enter valid usage values"}>
                {validNumbers ? compact.format(total) : "—"}
              </strong>
            </div>
            <div
              className="tp-ring"
              aria-hidden="true"
              style={{
                background: total
                  ? `conic-gradient(#36dfb1 ${share}%,#9699ff 0)`
                  : "#293548",
              }}
            />
          </div>
          <div className="tp-split">
            <span>
              <ArrowDownLeft size={15} />
              Input <b>{validNumbers ? compact.format(input) : "—"}</b>
            </span>
            <span>
              <ArrowUpRight size={15} />
              Output <b>{validNumbers ? compact.format(output) : "—"}</b>
            </span>
          </div>
          {(
            [
              [
                "repeatedPrefixShare",
                "Repeated prefix",
                "Share of input tokens shared across requests.",
                Copy,
              ],
              [
                "batchEligibleShare",
                "Batch eligible",
                "Requests that can wait up to 24 hours.",
                Timer,
              ],
            ] as const
          ).map(([key, label, hint, Icon]) => {
            const pct = Math.round(v[key] * 100);
            return (
              <label className="tp-range" key={key}>
                <span>
                  <Icon size={16} />
                  {label}
                  <b>{pct}%</b>
                </span>
                <input
                  type="range"
                  aria-label={label}
                  aria-valuetext={pct + "%"}
                  min={0}
                  max={100}
                  step={1}
                  value={pct}
                  style={{
                    backgroundImage: `linear-gradient(to right,#36dfb1 ${pct}%,#334253 ${pct}%)`,
                  }}
                  onChange={(e) =>
                    change({ [key]: Number(e.target.value) / 100 })
                  }
                />
                <small>{hint}</small>
              </label>
            );
          })}
        </aside>
      </div>
    </section>
  );
}
