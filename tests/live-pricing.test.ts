import { expect, it } from "vitest";
import { readPrices } from "../src/lib/live-pricing";
import { MODELS } from "../src/data/models";
import { generateReport } from "../src/lib/report-engine";
import type { WorkloadLine } from "../src/lib/workload-schema";

const line: WorkloadLine = {
  provider:"openai", modelId:"gpt-6.2-sol", taskType:"classification",
  qualityRequirement:"balanced", requestsPerMonth:100000,
  inputTokens:1000, outputTokens:500, repeatedPrefixShare:0, batchEligibleShare:0,
};
const quote = {inputPrice:3, outputPrice:12, cacheReadPrice:0.1,
  cacheWritePrice:3.75, syncedAt:"2026-12-18T02:17:00Z"};
it("uses the database snapshot without mutating the original catalog",()=>{
  const {models}=readPrices({rates:{[line.modelId]:quote}});
  expect(generateReport([line],models).currentMonthlyCost).toBeCloseTo(900);
  expect(generateReport([line]).currentMonthlyCost).toBeCloseTo(700);
});
it("keeps the fallback on incomplete or malformed prices",()=>{
  expect(readPrices({rates:{[line.modelId]:{...quote,inputPrice:-1}}}).models).toEqual(MODELS);
  expect(readPrices(null).models).toEqual(MODELS);
});
it("preserves the DeepSeek peak rate",()=>{
  expect(readPrices({rates:{"deepseek-flash":quote}}).models).toEqual(MODELS);
});
