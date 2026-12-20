import { it, expect, vi } from "vitest";
import { readPrices } from "../src/lib/live-pricing";
import { generateReport } from "../src/lib/report-engine";
import { mixPrices } from "../src/lib/price-review";
import type { WorkloadLine } from "../src/lib/workload-schema";
import { GET } from "../src/app/api/pricing/route";

vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));

const now = Date.parse("2026-12-19T12:00:00Z");
const w: WorkloadLine = {
  modelId: "gpt-6.2-sol",
  provider: "openai",
  requestsPerMonth: 100000,
  inputTokens: 1000,
  outputTokens: 500,
  taskType: "chat",
  qualityRequirement: "balanced",
  batchEligibleShare: 0,
  repeatedPrefixShare: 0,
};
function rate(f = 1, age = 0) {
  return {
    inputPrice: 2 * f,
    outputPrice: 10 * f,
    cacheReadPrice: 0.1 * f,
    cacheWritePrice: 2.5 * f,
    syncedAt: new Date(now - age * 86400000).toISOString(),
  };
}
const snapshot = (f = 1, age = 0) => ({ rates: { [w.modelId]: rate(f, age) } });
const read = (f = 0.5, history: unknown[] = []) =>
  readPrices({ ...snapshot(f), history }, now);
const one = () => read().models.filter((m) => m.id === w.modelId);
it("uses planning pricing for headline estimates and keeps the quote visible", () => {
  const report = generateReport([w], one());
  expect(report.currentMonthlyCost).toBeCloseTo(700);
  expect(report.lines[0].priceReview?.latest.baseline).toBeCloseTo(350);
  expect(report.lines[0].priceReview?.weekMonth.cost).toBeCloseTo(
    700 - (350 * 7) / 30,
  );
  expect(report.lines[0].priceReview?.weekYear.cost).toBeCloseTo(
    8400 - (4200 * 7) / 365,
  );
  expect(report.annualSavings).toBe(0);
});
it("does not select an otherwise expensive model just because of a temporary cut", () => {
  const snap = readPrices(
    { rates: { "gpt-6.3-astra": { ...rate(0.2), cacheReadPrice: 0.04 } } },
    now,
  );
  const line = generateReport(
    [w],
    snap.models.filter((m) => [w.modelId, "gpt-6.3-astra"].includes(m.id)),
  ).lines[0];
  expect(line.strategy).toBe("keep");
  expect(line.priceReview?.latest.model).toBe("GPT-6.3 Astra");
});
it("keeps an output increase when only input falls", () => {
  const model = readPrices(
    { rates: { [w.modelId]: { ...rate(), inputPrice: 1, outputPrice: 12 } } },
    now,
  ).models.find((m) => m.id === w.modelId);
  expect(model).toMatchObject({
    inputPrice: 2,
    outputPrice: 12,
    discountCheck: { fields: ["inputPrice"] },
  });
});
it("detects a cache-only drop", () => {
  expect(
    readPrices(
      { rates: { [w.modelId]: { ...rate(), cacheReadPrice: 0.05 } } },
      now,
    ).reviewedIds,
  ).toContain(w.modelId);
});
it("removes the warning on a return to the original rate", () => {
  expect(
    read(1, [snapshot(0.5, 1), snapshot(0.5, 2)]).reviewedIds,
  ).toHaveLength(0);
});
it("uses history if two UTC days confirm an earlier higher price", () => {
  const d = read(1.1, [snapshot(1.5, 1), snapshot(1.5, 2)]);
  expect(d.models.find((m) => m.id === w.modelId)?.inputPrice).toBe(3);
});
it("does not count duplicate syncs on one day as two days", () => {
  expect(
    read(1.1, [snapshot(1.5, 1), snapshot(1.5, 1.1)]).reviewedIds,
  ).toHaveLength(0);
});
it("ignores malformed, future and expired history", () => {
  expect(
    read(1.1, [
      snapshot(1.5, 31),
      snapshot(1.5, -3),
      snapshot(1.5, 1),
      null,
      {},
    ]).reviewedIds,
  ).toHaveLength(0);
});
it("does not label time-of-day rates as promotions", () => {
  const d = readPrices(
    {
      rates: {
        "deepseek-flash": {
          inputPrice: 0.15,
          outputPrice: 0.6,
          cacheReadPrice: 0.003,
          syncedAt: rate().syncedAt,
        },
      },
    },
    now,
  );
  expect(d.reviewedIds).toHaveLength(0);
  expect(d.fallbackIds).not.toContain("deepseek-flash");
});
it("checks the promotional interval", () => {
  expect(() => mixPrices(one(), 8, 7)).toThrow();
  expect(() => mixPrices(one(), 0, 0)).toThrow();
  expect(mixPrices(one(), 0, 30)[0].inputPrice).toBe(2);
  expect(mixPrices(one(), 30, 30)[0].inputPrice).toBe(1);
});
it("keeps using bundled rates on outage", () => {
  expect(readPrices(null).reviewedIds).toHaveLength(0);
});
it("fetches a bounded history and preserves rates at the top level", async () => {
  vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "public-test-key");
  const fetcher = vi.fn(async () =>
    Response.json([snapshot(), snapshot(1, 1)]),
  );
  vi.stubGlobal("fetch", fetcher);
  try {
    const body = await (await GET()).json();
    expect(body.rates).toEqual(snapshot().rates);
    expect(body.history).toHaveLength(1);
    expect(fetcher).toHaveBeenCalledWith(
      expect.stringContaining("limit=33"),
      expect.anything(),
    );
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
