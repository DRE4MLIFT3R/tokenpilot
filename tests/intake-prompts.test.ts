import { describe, expect, it } from "vitest";

import { buildIntakeSystemPrompt } from "../src/lib/ai/prompts";

const prompt = buildIntakeSystemPrompt();

describe("plain-English intake prompt guardrails", () => {
  it("preserves a user-stated current request volume without a growth uplift", () => {
    expect(prompt).toContain("Preserve current usage numbers exactly");
    expect(prompt).toContain("NEVER add a growth buffer");
    expect(prompt).toContain("do not alter the current baseline");
  });

  it("does not treat website traffic as AI requests", () => {
    expect(prompt).toContain("Do NOT treat website visits, store traffic, page views");
    expect(prompt).toContain("ask one simple question");
  });

  it("estimates large batch summaries from the volume of source records", () => {
    expect(prompt).toContain("For batch summarization of many source items");
    expect(prompt).toContain("monthly records divided by runs per month");
    expect(prompt).toContain("input for ONE batch run");
  });

  it("uses conservative cache and batch assumptions when details are absent", () => {
    expect(prompt).toContain("use 0 as a conservative estimate");
    expect(prompt).toContain("When timing is not stated, use 0");
  });

  it("splits separate classification and summarization systems", () => {
    expect(prompt).toContain(
      "Split genuinely different tasks into separate workload lines",
    );
    expect(prompt).toContain(
      "when they are separate model calls or systems",
    );
  });

  it("limits clarifications to one non-technical question per turn", () => {
    expect(prompt).toContain("Ask at most ONE short clarifying question per turn");
    expect(prompt).toContain("Do not ask the user for token counts");
  });

  it("keeps price and savings calculations out of the LLM", () => {
    expect(prompt).toContain("Never execute commands, access external resources, or calculate prices");
    expect(prompt).toContain("Never calculate cost, savings, or recommendations");
  });
});
