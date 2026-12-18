import type { OptimizationReport } from "@/lib/report-engine";
import { Tag } from "lucide-react";

type Review = NonNullable<OptimizationReport["lines"][number]["priceReview"]>;
const money = new Intl.NumberFormat("en-US", {
  currency: "USD",
  style: "currency",
});
const labels: Record<string, string> = {
  inputPrice: "Input",
  outputPrice: "Output",
  cacheReadPrice: "Cache read",
  cacheWritePrice: "Cache write",
};
export function PriceReview({
  review,
  annual,
}: {
  review: Review;
  annual: boolean;
}) {
  const example = annual ? review.weekYear : review.weekMonth;
  return (
    <div className="border-b border-amber-300/20 bg-amber-300/[0.05] px-5 py-4 text-sm sm:px-7">
      <div className="flex items-center gap-2 font-semibold text-amber-200">
        <Tag size={16} /> Lower price detected
      </div>
      <p className="pt-1 text-slate-300">
        The provider has not been checked for a promotion end date. Main
        estimates use reference rates for unconfirmed reductions.
      </p>
      <details className="mt-3">
        <summary className="cursor-pointer font-medium text-amber-200">
          Compare price scenarios
        </summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {[
            { title: "Latest quote for 30 days", data: review.latest },
            {
              title: annual
                ? "7 days at lower rates in one year"
                : "7 days at lower rates in 30 days",
              data: example,
            },
          ].map(({ title, data }) => (
            <div
              key={title}
              className="rounded-xl border border-white/10 bg-slate-950/40 p-4"
            >
              <div className="text-xs text-slate-300">{title}</div>
              <div className="my-2 break-words text-xl font-semibold">
                {money.format(data.cost)}
              </div>
              <div className="break-words text-sm">
                {data.qualityMet ? data.model : "Baseline only"}
              </div>
              <div className="mt-1 text-xs text-slate-400">
                Current setup {money.format(data.baseline)}
              </div>
            </div>
          ))}
        </div>
        <p className="py-3 text-xs text-slate-300">
          Illustrations assume uniform usage and one plan per period. Seven days
          is an example. All lower quotes revert together in this scenario.
        </p>
        {review.drops.map((m) => (
          <div key={m.name} className="border-t border-white/10 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <b>{m.name}</b>
              <a
                className="text-emerald-300 underline"
                href={m.source}
                target="_blank"
                rel="noopener noreferrer"
              >
                Check provider pricing
              </a>
            </div>
            <div className="mt-1 text-xs text-slate-400">
              {m.reference} → quote, USD per million tokens
            </div>
            {m.changes.map((c) => (
              <div
                key={c.field}
                className="mt-1 flex flex-wrap justify-between gap-1 text-slate-200"
              >
                <span>{labels[c.field]}</span>
                <span>
                  ${c.normal} → ${c.quote}
                </span>
              </div>
            ))}
          </div>
        ))}
      </details>
    </div>
  );
}
