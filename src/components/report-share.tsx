"use client";

import { useState } from "react";
import { Copy, ExternalLink, Share2 } from "lucide-react";
import type { WorkloadLine } from "../lib/workload-schema";
import { formatReportMoney, reportIdSchema } from "../lib/reports/public-report";

export function ReportShare({ workloads }: { workloads: WorkloadLine[] }) {
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<{ url: string; annualSavings: number } | null>(null);
  const [message, setMessage] = useState("");

  async function create() {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workloads }),
        signal: AbortSignal.timeout(14000),
      });
      const body = await response.json();
      if (!response.ok || !reportIdSchema.safeParse(body.id).success || typeof body.annualSavings !== "number" || !Number.isFinite(body.annualSavings)) {
        setMessage(typeof body.message === "string" ? body.message : "Report sharing is unavailable.");
        return;
      }
      setSaved({ url: new URL("/reports/" + body.id, window.location.origin).href, annualSavings: body.annualSavings });
      setMessage("Public link created.");
    } catch {
      setMessage("Could not create a link. Your result is unchanged.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!saved) return;
    try {
      await navigator.clipboard.writeText(saved.url);
      setMessage("Link copied.");
    } catch {
      setMessage("Select and copy the link below.");
    }
  }

  return (
    <section aria-label="Share report" className="rounded-2xl border border-white/10 bg-[#111822] p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <h3 className="flex items-center gap-2 text-lg font-semibold text-white"><Share2 size={18} className="text-emerald-300" /> Share your report</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            Anyone with the link can view your model choices, usage volumes and savings for 30 days. No email, company details or raw prompts are shared. The saved estimate is recalculated with the latest available planning rates.
          </p>
        </div>
        {!saved && <button type="button" disabled={busy} onClick={create} className="rounded-xl bg-emerald-300 px-4 py-3 text-sm font-semibold text-slate-950 disabled:opacity-50">{busy ? "Creating link…" : "Create public link"}</button>}
      </div>
      {saved && (
        <div className="mt-4 space-y-3">
          <p className="text-sm text-emerald-300">Saved annual savings: {formatReportMoney(saved.annualSavings)}</p>
          <label className="block text-xs text-slate-300">Public report URL
            <input value={saved.url} readOnly onFocus={(event) => event.currentTarget.select()} className="mt-1 block w-full rounded-lg border border-white/10 bg-[#0b1017] p-3 text-sm text-white" />
          </label>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={copy} className="inline-flex items-center gap-2 rounded-lg bg-emerald-300 px-4 py-2 text-sm font-semibold text-slate-950"><Copy size={16}/> Copy link</button>
            <a href={saved.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-4 py-2 text-sm text-white">Open report <ExternalLink size={16}/></a>
          </div>
        </div>
      )}
      {message && <p role="status" className="mt-3 text-sm text-slate-300">{message}</p>}
    </section>
  );
}
