import Link from "next/link";

import {
  ArrowUpRight,
  Zap,
  ShieldCheck,
  Calculator,
} from "lucide-react";

import WorkloadForm from "@/components/workload-form";

export default function Home() {
  return (
    <main className="min-h-screen bg-[#0b1017] text-white">

      {/* Navbar */}
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6">

        <Link
          href="/"
          className="flex items-center gap-2 text-xl font-bold"
        >
          <Zap className="text-emerald-400" />
          TokenPilot
        </Link>

        <a
          href="#calculator"
          className="rounded-xl border border-white/15 px-4 py-2 text-sm transition hover:bg-white/10"
        >
          Launch optimizer
        </a>

      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-5xl px-6 pb-20 pt-20 text-center">

        <h1 className="text-5xl font-bold tracking-tight sm:text-7xl">
          Cut AI costs.

          <span className="block text-emerald-400">
            Keep the intelligence.
          </span>
        </h1>

        <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-400">
          Analyze your LLM workload, compare suitable models,
          and discover how much you could save through
          caching, batching and intelligent routing.
        </p>

        <a
          href="#calculator"
          className="mt-8 inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-6 py-3 font-semibold text-slate-950 transition hover:bg-emerald-300"
        >
          Calculate my savings
          <ArrowUpRight size={18} />
        </a>

        <div className="mt-10 flex flex-wrap justify-center gap-6 text-sm text-slate-400">

          <span className="flex items-center gap-2">
            <Calculator size={16} />
            6 AI providers
          </span>

          <span className="flex items-center gap-2">
            <ShieldCheck size={16} />
            No login required
          </span>

          <span className="flex items-center gap-2">
            <Zap size={16} />
            Instant estimates
          </span>

        </div>

      </section>

      {/* Workload Calculator */}
      <section
        id="calculator"
        className="mx-auto max-w-6xl scroll-mt-10 px-6 pb-24"
      >
        <WorkloadForm />
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 px-6 py-8 text-center text-sm text-slate-500">
        TokenPilot · AI cost estimates based on published pricing
      </footer>

    </main>
  );
}