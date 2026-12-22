
import { describe, expect, it, vi } from "vitest";

import { extractWorkload } from "../src/lib/ai/intake-engine";
import type { AIProvider } from "../src/lib/ai/client";

const input = {
  description:
    "We use GPT-6.2 Sol for 40000 customer support chats per month, with 2000 input and 500 output tokens.",
};

const workload = {
  provider: "openai",
  modelId: "gpt-6.2-sol",
  requestsPerMonth: 40000,
  inputTokens: 2000,
  outputTokens: 500,
  taskType: "chat",
  qualityRequirement: "balanced",
  repeatedPrefixShare: 0,
  batchEligibleShare: 0,
};

const validLine = {
  workload,
  inferredFields: [
    "qualityRequirement",
    "repeatedPrefixShare",
    "batchEligibleShare",
  ],
  assumptions: ["Balanced quality was assumed."],
};

const validResponse = {
  workloads: [validLine],
  warnings: [],
};

function mockProvider(response: unknown): AIProvider {
  return {
    name: "mock",
    model: "test-model",
    generate: vi.fn(async () => JSON.stringify(response)),
  };
}

describe("AI Intake Engine", () => {
  it("extracts a valid workload", async () => {
    const result = await extractWorkload(
      input,
      mockProvider(validResponse)
    );

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.workloads[0].workload)
        .toEqual(workload);
    }
  });

  it("extracts multiple workloads", async () => {
    const result = await extractWorkload(
      input,
      mockProvider({
        workloads: [validLine, validLine],
        warnings: [],
      })
    );

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.workloads).toHaveLength(2);
    }
  });

  it("preserves inferred fields", async () => {
    const result = await extractWorkload(
      input,
      mockProvider(validResponse)
    );

    if (!result.success) {
      throw new Error("Expected valid extraction");
    }

    expect(result.data.workloads[0].inferredFields)
      .toContain("qualityRequirement");
  });

  it("rejects empty input without calling AI", async () => {
    const provider = mockProvider(validResponse);

    const result = await extractWorkload(
      { description: "" },
      provider
    );

    expect(result).toMatchObject({
      success: false,
      code: "INVALID_INPUT",
    });

    expect(provider.generate).not.toHaveBeenCalled();
  });

  it("rejects oversized input", async () => {
    const provider = mockProvider(validResponse);

    const result = await extractWorkload(
      { description: "a".repeat(8001) },
      provider
    );

    expect(result).toMatchObject({
      success: false,
      code: "INVALID_INPUT",
    });

    expect(provider.generate).not.toHaveBeenCalled();
  });

  it("rejects malformed JSON", async () => {
    const provider: AIProvider = {
      name: "mock",
      model: "test-model",
      generate: async () => "Invalid JSON",
    };

    const result = await extractWorkload(input, provider);

    expect(result).toMatchObject({
      success: false,
      code: "INVALID_OUTPUT",
      fallback: "manual",
    });
  });

  it("rejects hallucinated model IDs", async () => {
    const result = await extractWorkload(
      input,
      mockProvider({
        workloads: [{
          ...validLine,
          workload: {
            ...workload,
            modelId: "nonexistent-model",
          },
        }],
        warnings: [],
      })
    );

    expect(result).toMatchObject({
      success: false,
      code: "INVALID_OUTPUT",
    });
  });

  it("rejects incorrect provider-model combinations", async () => {
    const result = await extractWorkload(
      input,
      mockProvider({
        workloads: [{
          ...validLine,
          workload: {
            ...workload,
            provider: "google",
          },
        }],
        warnings: [],
      })
    );

    expect(result).toMatchObject({
      success: false,
      code: "INVALID_OUTPUT",
    });
  });

  it("rejects negative token counts", async () => {
    const result = await extractWorkload(
      input,
      mockProvider({
        workloads: [{
          ...validLine,
          workload: {
            ...workload,
            inputTokens: -100,
          },
        }],
        warnings: [],
      })
    );

    expect(result).toMatchObject({
      success: false,
      code: "INVALID_OUTPUT",
    });
  });

  it("rejects invalid percentages", async () => {
    const result = await extractWorkload(
      input,
      mockProvider({
        workloads: [{
          ...validLine,
          workload: {
            ...workload,
            repeatedPrefixShare: 1.5,
          },
        }],
        warnings: [],
      })
    );

    expect(result).toMatchObject({
      success: false,
      code: "INVALID_OUTPUT",
    });
  });

  it("asks a follow-up question instead of failing when usage volume is missing", async () => {
    const result = await extractWorkload(
      input,
      mockProvider({
        workloads: [],
        clarifyingQuestions: [
          "Roughly how many people or conversations use this AI each month? A range is fine.",
        ],
        warnings: [],
      })
    );

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.workloads).toHaveLength(0);
      expect(result.data.clarifyingQuestions).toHaveLength(1);
    }
  });

  it("falls back when the model returns neither a workload nor a clarification question", async () => {
    const result = await extractWorkload(
      input,
      mockProvider({
        workloads: [],
        warnings: ["Missing usage information."],
      })
    );

    expect(result).toMatchObject({
      success: false,
      code: "INCOMPLETE_WORKLOAD",
      fallback: "manual",
    });
  });

  it("handles provider failures", async () => {
    const provider: AIProvider = {
      name: "mock",
      model: "test-model",
      generate: async () => {
        throw new Error("Service unavailable");
      },
    };

    const result = await extractWorkload(input, provider);

    expect(result).toMatchObject({
      success: false,
      code: "PROVIDER_ERROR",
      fallback: "manual",
    });
  });

  it("handles AI timeout", async () => {
    vi.useFakeTimers();

    try {
      const provider: AIProvider = {
        name: "mock",
        model: "test-model",
        generate: () => new Promise<string>(() => {}),
      };

      const pending = extractWorkload(input, provider);

      await vi.advanceTimersByTimeAsync(20001);

      const result = await pending;

      expect(result).toMatchObject({
        success: false,
        code: "TIMEOUT",
        fallback: "manual",
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("rejects unexpected AI-generated fields", async () => {
    const result = await extractWorkload(
      input,
      mockProvider({
        ...validResponse,
        monthlySavings: 999999,
      })
    );

    expect(result).toMatchObject({
      success: false,
      code: "INVALID_OUTPUT",
    });
  });
});
