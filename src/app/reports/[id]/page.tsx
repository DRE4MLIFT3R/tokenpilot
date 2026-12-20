import { cache, Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { readReport } from "../../../lib/reports/report-store";
import { formatReportMoney as money, reportIdSchema } from "../../../lib/reports/public-report";

type Props = { params: Promise<{ id: string }> };
const lookup = cache(async (id: string) => {
  if (!reportIdSchema.safeParse(id).success) return { report: null, unavailable: false };
  await connection();
  try {
    const report = await readReport(id);
    return report ? { report, unavailable: false } : { report: null, unavailable: false };
  } catch {
    return { report: null, unavailable: true };
  }
});

function siteOrigin() {
  try {
    const url = new URL(process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL : "http://localhost:3000"));
    if (url.protocol === "https:" || url.protocol === "http:") return url.origin;
  } catch { /* use local development origin */ }
  return "http://localhost:3000";
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const { report } = await lookup(id);
  const robots = { index: false, follow: false };
  if (!report || !reportIdSchema.safeParse(id).success) return { title: "Report unavailable | TokenPilot", robots };
  const title = money(report.annualSavings) + " estimated annual savings | TokenPilot";
  const description = "Compare current and optimized LLM workload costs using a saved pricing estimate.";
  const image = new URL("/api/reports/" + id + "/image", siteOrigin()).href;
  return {
    title, description, robots,
    openGraph: { title, description, type: "website", url: new URL("/reports/" + id, siteOrigin()).href, images: [{ url: image, width: 1200, height: 630, alt: title }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
function Brand() {
  return <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-6">
    <Link href="/" className="text-xl font-bold text-emerald-300">TokenPilot</Link>
    <Link href="/#calculator" className="rounded-lg border border-white/15 px-4 py-2 text-sm text-white">Analyze your workload</Link>
  </header>;
}
async function ReportContent({ params }: Props) {
  const { id } = await params;
  const { report, unavailable } = await lookup(id);
  if (!report) return (
    <div className="mx-auto max-w-2xl px-6 py-24 text-center">
      <h1 className="text-3xl font-bold">{unavailable ? "Report temporarily unavailable" : "Report not found"}</h1>
      <p className="mt-4 text-slate-400">{unavailable ? "Try opening the link again later." : "This link may have expired or may be incorrect."}</p>
      <Link href="/" className="mt-6 inline-block rounded-xl bg-emerald-300 px-5 py-3 font-semibold text-slate-950">Start a new report</Link>
    </div>
  );
  const levers = [
    ["Model switching", report.savingsBreakdown.modelSwitch],
    ["Prompt caching", report.savingsBreakdown.caching],
    ["Batch processing", report.savingsBreakdown.batch],
    ["Smart routing", report.savingsBreakdown.routing],
  ] as const;
  return (
    <div className="mx-auto max-w-6xl space-y-7 px-5 pb-16 pt-8 sm:px-6">
      <section className="rounded-3xl border border-emerald-400/20 bg-[#111c23] p-6 sm:p-9">
        <p className="text-sm text-slate-400">Saved report · {new Date(report.createdAt).toISOString().slice(0, 10)} UTC</p>
        <h1 className="mt-3 text-3xl font-bold sm:text-4xl">Estimated annual savings</h1>
        <p className="mt-4 break-words text-4xl font-bold tracking-tight text-emerald-300 sm:text-6xl">{money(report.annualSavings)}</p>
        <p className="mt-3 text-slate-300">{report.savingsPercentage.toFixed(1)}% potential monthly savings across {report.lines.length} workload{report.lines.length !== 1 ? "s" : ""}.</p>
        <p className="mt-4 text-xs leading-relaxed text-slate-400">{report.pricingStatus}</p>
      </section>
      <div className="grid gap-3 sm:grid-cols-3">
        {([["Current monthly cost", report.currentMonthlyCost], ["Optimized monthly cost", report.optimizedMonthlyCost], ["Monthly savings", report.monthlySavings]] as const).map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-white/10 bg-[#111822] p-5">
            <p className="text-sm text-slate-400">{label}</p><p className="mt-2 break-words text-2xl font-semibold">{money(value)}</p>
          </div>
        ))}
      </div>
      <section className="rounded-2xl border border-white/10 bg-[#111822] p-6">
        <h2 className="text-lg font-semibold">Savings breakdown</h2>
        <div className="mt-5 space-y-4">
          {levers.map(([label, value]) => (
            <div key={label}>
              <div className="flex flex-wrap justify-between gap-2 text-sm"><span>{label}</span><span>{money(value)}</span></div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-emerald-400" style={{ width: (report.monthlySavings ? Math.max(0, Math.min(100, value / report.monthlySavings * 100)) : 0) + "%" }}/></div>
            </div>
          ))}
        </div>
        <p className="mt-5 text-sm text-slate-400">Illustrative additional committed-capacity savings at 20%: {money(report.committedSavings)} per month.</p>
      </section>
      {report.lines.map((line, index) => (
        <section key={index} className="rounded-2xl border border-white/10 bg-[#111822] p-5 sm:p-6">
          <h2 className="text-xl font-semibold">Workload {index + 1}</h2>
          <p className="mt-2 text-sm text-slate-400">{line.workload.requestsPerMonth.toLocaleString("en-US")} requests/month · {line.workload.inputTokens.toLocaleString("en-US")} input / {line.workload.outputTokens.toLocaleString("en-US")} output tokens · {line.workload.taskType}</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-[#0b1017] p-4"><p className="text-xs text-slate-400">Current model</p><p className="mt-2 font-semibold">{line.currentModel}</p><p className="mt-2">{money(line.currentMonthlyCost)}/mo</p></div>
            <div className="rounded-xl border border-emerald-300/20 bg-emerald-300/5 p-4"><p className="text-xs text-emerald-300">Recommended plan · {line.strategy}</p><p className="mt-2 font-semibold">{line.recommendedModel}</p><p className="mt-2">{money(line.optimizedMonthlyCost)}/mo</p></div>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">{line.reason}</p>
          {!line.qualityMet && <p className="mt-2 text-sm text-amber-200">Selected quality target was not met.</p>}
          {line.warnings.map((warning) => <p key={warning} className="mt-2 text-xs text-amber-200">{warning}</p>)}
          {line.options.length > 0 && <div className="mt-5 divide-y divide-white/10">
            <h3 className="pb-3 text-sm font-semibold">Top model options</h3>
            {line.options.map((option) => <div key={option.model} className="flex flex-wrap justify-between gap-3 py-3 text-sm"><div><p>{option.model} · Tier {option.tier}</p><p className="mt-1 text-xs text-slate-400">{option.tradeOff}</p></div><span className="font-medium text-emerald-300">{money(option.optimizedMonthlyCost)}/mo</span></div>)}
          </div>}
        </section>
      ))}
      <p className="text-sm leading-relaxed text-slate-400">This is a saved estimate, not a guarantee of quality or future prices. Links expire after 30 days.</p>
      <Link href="/#calculator" className="inline-block rounded-xl bg-emerald-300 px-5 py-3 font-semibold text-slate-950">Calculate your own savings</Link>
    </div>
  );
}
export default function Page({ params }: Props) {
  return <main className="min-h-screen bg-[#0b1017] text-white"><Brand/><Suspense fallback={<p className="p-8 text-center text-slate-300">Loading report…</p>}><ReportContent params={params}/></Suspense></main>;
}
