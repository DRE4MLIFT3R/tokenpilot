import { vi, it, expect, afterEach } from "vitest";
import { POST } from "../src/app/api/intake/route";
import { reserveAIRequest } from "../src/lib/security/ai-guard";

vi.mock("../src/lib/security/ai-guard", () => ({
  reserveAIRequest: vi.fn(),
}));
vi.mock("../src/lib/security/client-ip", () => ({
  getClientIP: () => "127.0.0.1",
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

function call(description = "Gemini for 40,000 customer support chats per month") {
  return POST(new Request("https://example.invalid", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ description }),
  }));
}

function setup() {
  vi.stubEnv("AI_FREE_ONLY", "true");
  vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
  vi.stubEnv("AI_MAX_REQUEST_MICROUSD", "100");
  vi.stubGlobal("fetch", vi.fn());
}

const data = {
  clarifyingQuestions: [],
  warnings: [],
  workloads: [{
    inferredFields: [],
    assumptions: [],
    workload: {
      provider: "openai",
      modelId: "gpt-6.2-sol",
      requestsPerMonth: 40000,
      inputTokens: 2000,
      outputTokens: 500,
      taskType: "chat",
      qualityRequirement: "balanced",
      repeatedPrefixShare: 0,
      batchEligibleShare: 0,
    },
  }],
};

function geminiResponse(payload: unknown = data, finishReason = "STOP") {
  return Response.json({
    candidates: [{
      finishReason,
      content: { parts: [{ text: JSON.stringify(payload) }] },
    }],
  });
}

it("rejects oversized descriptions before reservation", async () => {
  setup();
  expect((await call("x".repeat(8001))).status).toBe(400);
  expect(reserveAIRequest).not.toHaveBeenCalled();
});

it("keeps cloud analysis off unless explicitly enabled", async () => {
  setup();
  vi.stubEnv("AI_FREE_ONLY", "");
  expect((await call()).status).toBe(503);
  expect(fetch).not.toHaveBeenCalled();
});

it("requires only the Gemini key in addition to existing safety settings", async () => {
  setup();
  vi.stubEnv("GEMINI_API_KEY", "");
  expect((await call()).status).toBe(503);
  expect(fetch).not.toHaveBeenCalled();
});

it("blocks over-quota requests before calling Gemini", async () => {
  setup();
  vi.mocked(reserveAIRequest).mockResolvedValue({
    allowed: false,
    reason: "MINUTE_LIMIT",
  });
  expect((await call()).status).toBe(429);
  expect(fetch).not.toHaveBeenCalled();
});

it("sends a Gemini request and returns validated workloads for review", async () => {
  setup();
  vi.mocked(reserveAIRequest).mockResolvedValue({
    allowed: true,
    reason: "OK",
  });
  vi.mocked(fetch).mockResolvedValue(geminiResponse());

  const response = await call();
  expect(await response.json()).toEqual({ success: true, data });
  expect(reserveAIRequest).toHaveBeenCalledWith("127.0.0.1", 100);
  expect(fetch).toHaveBeenCalledTimes(1);

  const [url, init] = vi.mocked(fetch).mock.calls[0];
  expect(String(url)).toContain(
    "/v1beta/models/gemini-3.5-flash-lite:generateContent",
  );
  expect(new Headers(init?.headers).get("x-goog-api-key"))
    .toBe("test-gemini-key");
  expect(JSON.parse(String(init?.body)).generationConfig.responseMimeType)
    .toBe("application/json");
});

it("blocks requests when the global budget is exhausted", async () => {
  setup();
  vi.mocked(reserveAIRequest).mockResolvedValue({
    allowed: false,
    reason: "GLOBAL_BUDGET_LIMIT",
  });
  expect((await call()).status).toBe(429);
  expect(fetch).not.toHaveBeenCalled();
});

it("uses the manual fallback when Gemini quota is exhausted", async () => {
  setup();
  vi.mocked(reserveAIRequest).mockResolvedValue({
    allowed: true,
    reason: "OK",
  });
  vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 429 }));

  const response = await call();
  const result = await response.json();
  expect(response.status).toBe(429);
  expect(result.fallback).toBe("manual");
});

it("rejects incomplete Gemini responses", async () => {
  setup();
  vi.mocked(reserveAIRequest).mockResolvedValue({
    allowed: true,
    reason: "OK",
  });
  vi.mocked(fetch).mockResolvedValue(geminiResponse(data, "MAX_TOKENS"));

  const response = await call();
  expect(response.ok).toBe(false);
  expect((await response.json()).fallback).toBe("manual");
});

it("rejects malformed JSON from Gemini", async () => {
  setup();
  vi.mocked(reserveAIRequest).mockResolvedValue({
    allowed: true,
    reason: "OK",
  });
  vi.mocked(fetch).mockResolvedValue(Response.json({
    candidates: [{
      finishReason: "STOP",
      content: { parts: [{ text: "not-json" }] },
    }],
  }));

  const response = await call();
  expect(response.status).toBe(422);
  expect((await response.json()).fallback).toBe("manual");
});

it("rejects invalid structured workloads from Gemini", async () => {
  setup();
  vi.mocked(reserveAIRequest).mockResolvedValue({
    allowed: true,
    reason: "OK",
  });
  vi.mocked(fetch).mockResolvedValue(geminiResponse({
    ...data,
    workloads: [{
      ...data.workloads[0],
      workload: { ...data.workloads[0].workload, modelId: "not-a-real-model" },
    }],
  }));

  const response = await call();
  expect(response.status).toBe(422);
  expect((await response.json()).fallback).toBe("manual");
});

it("fails closed when Supabase usage checks are unavailable", async () => {
  setup();
  vi.mocked(reserveAIRequest).mockResolvedValue({
    allowed: false,
    reason: "UNAVAILABLE",
  });
  expect((await call()).status).toBe(503);
  expect(fetch).not.toHaveBeenCalled();
});

it("returns a follow-up question when the user has not supplied enough usage context", async () => {
  setup();
  vi.mocked(reserveAIRequest).mockResolvedValue({
    allowed: true,
    reason: "OK",
  });
  const clarification = {
    workloads: [],
    clarifyingQuestions: [
      "Roughly how many people or conversations use this AI each month? A range is fine.",
    ],
    warnings: [],
  };
  vi.mocked(fetch).mockResolvedValue(geminiResponse(clarification));

  const response = await call("I run an online store with an AI support chatbot.");
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    success: true,
    data: clarification,
  });
});

it("handles Gemini authentication failure safely", async () => {
  setup();
  vi.mocked(reserveAIRequest).mockResolvedValue({
    allowed: true,
    reason: "OK",
  });
  vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 401 }));

  const response = await call();
  const result = await response.json();
  expect(response.status).toBe(503);
  expect(result.fallback).toBe("manual");
});
