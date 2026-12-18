import { expect, it } from "vitest";
import { readPrices } from "../src/lib/live-pricing";
import { MODELS } from "../src/data/models";
import { generateReport } from "../src/lib/report-engine";
import type { WorkloadLine } from "../src/lib/workload-schema";

const line: WorkloadLine = {
  provider: "openai",
  modelId: "gpt-6.2-sol",
  taskType: "classification",
  qualityRequirement: "balanced",
  requestsPerMonth: 100000,
  inputTokens: 1000,
  outputTokens: 500,
  repeatedPrefixShare: 0,
  batchEligibleShare: 0,
};

const quote = {
  inputPrice: 3,
  outputPrice: 12,
  cacheReadPrice: 0.1,
  cacheWritePrice: 3.75,
  syncedAt: "2026-12-18T02:17:00Z",
};

it("uses live pricing without mutating the original catalog", () => {
  const { models } = readPrices({
    rates: {
      [line.modelId]: quote,
    },
  });

  expect(
    generateReport([line], models).currentMonthlyCost
  ).toBeCloseTo(900);

  expect(
    generateReport([line]).currentMonthlyCost
  ).toBeCloseTo(700);
});

it("keeps fallback pricing on malformed data", () => {
  expect(
    readPrices({
      rates: {
        [line.modelId]: {
          ...quote,
          inputPrice: -1,
        },
      },
    }).models
  ).toEqual(MODELS);

  expect(readPrices(null).models).toEqual(MODELS);
});

it("uses live DeepSeek pricing for cost calculations", () => {
  const { models } = readPrices({
    rates: {
      "deepseek-flash": {
        inputPrice: 0.15,
        outputPrice: 0.6,
        cacheReadPrice: 0.003,
        syncedAt: "2026-12-18T12:25:26Z",
      },
    },
  });

  const model = models.find(
    (item) => item.id === "deepseek-flash"
  );

  expect(model?.inputPrice).toBe(0.15);
  expect(model?.outputPrice).toBe(0.6);
  expect(model?.cacheReadPrice).toBe(0.003);

  const report = generateReport(
    [
      {
        ...line,
        provider: "deepseek",
        modelId: "deepseek-flash",
      },
    ],
    models
  );

  expect(report.currentMonthlyCost).toBeCloseTo(45);
});

it("retains DeepSeek fallback when live prices are invalid", () => {
  const { models } = readPrices({
    rates: {
      "deepseek-flash": {
        inputPrice: -1,
        outputPrice: 0.6,
        cacheReadPrice: 0.003,
        syncedAt: "2026-12-18T12:25:26Z",
      },
    },
  });

  expect(models).toEqual(MODELS);
});

it("shows complete sync without fallback warning", () => {
  const rates = Object.fromEntries(
    MODELS.map((model) => [
      model.id,
      {
        inputPrice: model.inputPrice,
        outputPrice: model.outputPrice,
        cacheReadPrice: model.cacheReadPrice,
        cacheWritePrice: model.cacheWritePrice,
        syncedAt: new Date().toISOString(),
      },
    ])
  );

  const { status } = readPrices({ rates });

  expect(status).toContain(
    `${MODELS.length}/${MODELS.length} synced`
  );

  expect(status).not.toContain("fallback");
});