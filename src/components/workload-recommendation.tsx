import { PriceReview } from "./price-review";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CircleCheck,
  Info,
  Layers,
  Network,
  Repeat2,
  ShieldCheck,
  TrendingDown,
  TriangleAlert,
} from "lucide-react";
import type { OptimizationReport } from "@/lib/report-engine";
import type { Provider } from "@/types/model";
import "./workload-recommendation.css";

type Props = {
  line: OptimizationReport["lines"][number];
  index: number;
  providers: Record<Provider, string>;
};

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export function WorkloadRecommendation({ line, index, providers }: Props) {
  const [annual, setAnnual] = useState(false);
  const amount = (monthly: number) => usd.format(monthly * (annual ? 12 : 1));
  const period = annual ? "Annual" : "Monthly";
  const routing = line.strategy === "route";
  const switching = line.strategy === "switch";
  const Strategy = routing ? Network : switching ? Repeat2 : ShieldCheck;
  const percent =
    line.currentMonthlyCost > 0
      ? Math.max(
          0,
          Math.min(100, (100 * line.monthlySavings) / line.currentMonthlyCost),
        )
      : 0;
  const change = line.monthlySavings;
  const highest = Math.max(
    0,
    ...line.recommendations.map((m) => m.optimizedMonthlyCost),
  );
  const showRing = line.currentMonthlyCost > 0 && change >= 0;

  return (
    <article
      className="tpr"
      aria-label={`Workload ${index + 1} recommendation`}
    >
      <header>
        <div className="tpr-name">
          <Layers size={18} aria-hidden="true" />
          <h3>Workload {index + 1}</h3>
          <span>Recommendation</span>
        </div>
        <div className="tpr-period" role="group" aria-label="Cost period">
          {["Monthly", "Annual"].map((label, i) => (
            <button
              key={label}
              type="button"
              aria-pressed={annual === Boolean(i)}
              onClick={() => setAnnual(Boolean(i))}
            >
              {label}
            </button>
          ))}
        </div>
      </header>
      {line.priceReview && (
        <PriceReview review={line.priceReview} annual={annual} />
      )}
      <div className="tpr-top">
        <div className="tpr-main">
          <div className="tpr-compare">
            <div>
              <span>Current model</span>
              <h4>{line.currentModel}</h4>
              <strong>{amount(line.currentMonthlyCost)}</strong>
            </div>
            <span className="tpr-arrow">
              <ArrowRight size={18} aria-hidden="true" />
            </span>
            <div className="tpr-target">
              <span>
                <CircleCheck size={15} aria-hidden="true" />
                {routing
                  ? "Routing plan"
                  : switching
                    ? "Recommended model"
                    : !line.qualityMet
                      ? "Baseline only"
                      : "Optimized setup"}
              </span>
              <h4>{line.recommendedModel}</h4>
              <strong>{amount(line.optimizedMonthlyCost)}</strong>
            </div>
          </div>
          <div className="tpr-why">
            <Info size={16} aria-hidden="true" />
            <div>
              <h4>Why this recommendation?</h4>
              <p>{line.reason}</p>
            </div>
          </div>
        </div>
        <aside>
          <div className="tpr-tag">
            <Strategy size={15} aria-hidden="true" />
            {routing
              ? "Smart routing"
              : switching
                ? "Model switching"
                : !line.qualityMet
                  ? "Review quality target"
                  : "Keep current model"}
          </div>
          <div className="tpr-saving">
            <div>
              <span>
                {period} {change < 0 ? "cost increase" : "savings"}
              </span>
              <strong className={change < 0 ? "tpr-loss" : ""}>
                {amount(Math.abs(change))}
              </strong>
            </div>
            {showRing && (
              <svg
                viewBox="0 0 80 80"
                width="76"
                height="76"
                aria-hidden="true"
              >
                <circle
                  cx="40"
                  cy="40"
                  r="34"
                  fill="none"
                  stroke="#324252"
                  strokeWidth="7"
                />
                <circle
                  cx="40"
                  cy="40"
                  r="34"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="7"
                  pathLength="100"
                  strokeDasharray={`${percent} 100`}
                  transform="rotate(-90 40 40)"
                />
                <TrendingDown x="26" y="26" size={28} />
              </svg>
            )}
          </div>
          {showRing && (
            <p className="tpr-rate">
              {percent === 0
                ? "No change in cost"
                : percent.toFixed(2) + "% lower cost"}
            </p>
          )}
          <small>
            {annual
              ? "Assumes unchanged usage and pricing for 12 months."
              : "Estimated from usage and planning rates."}
          </small>
        </aside>
      </div>
      <div className="tpr-options">
        <h4>Top model options</h4>
        {line.recommendations.length ? (
          <table>
            <thead>
              <tr>
                <th>Model</th>
                <th>Quality tier</th>
                <th>{period} cost</th>
                <th>Source</th>
              </tr>
            </thead>
            <tbody>
              {line.recommendations.map((m, i) => {
                const selected =
                  switching && m.modelName === line.recommendedModel;
                const width =
                  highest > 0 ? (100 * m.optimizedMonthlyCost) / highest : 0;
                return (
                  <tr
                    key={m.modelId}
                    className={selected ? "tpr-selected" : ""}
                  >
                    <th scope="row">
                      <div className="tpr-model">
                        <span className="tpr-index">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <div>
                          <b>{m.modelName}</b>
                          <small>{providers[m.provider]}</small>
                          <small>{m.tradeOff}</small>
                        </div>
                      </div>
                    </th>
                    <td>
                      <span className="tpr-tier">
                        {m.qualityTier === 3
                          ? "Frontier"
                          : m.qualityTier === 2
                            ? "Balanced"
                            : "Basic"}
                      </span>
                    </td>
                    <td>
                      <div className="tpr-cost">
                        <span aria-hidden="true">
                          <i style={{ width: width + "%" }} />
                        </span>
                        <b>{amount(m.optimizedMonthlyCost)}</b>
                      </div>
                    </td>
                    <td>
                      <a
                        href={m.source}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Pricing source for ${m.modelName} (opens in new tab)`}
                      >
                        Pricing <ArrowUpRight size={15} aria-hidden="true" />
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p>No verified alternative is available for this workload size.</p>
        )}
        {Array.from(new Set(line.warnings)).map((w) => (
          <p key={w} className="tpr-warning">
            <TriangleAlert size={16} aria-hidden="true" />
            {w}
          </p>
        ))}
      </div>
    </article>
  );
}
