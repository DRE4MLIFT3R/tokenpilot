import { vi, it, expect, afterEach } from "vitest";
import { POST } from "../src/app/api/intake/route";
import { reserveAIRequest } from "../src/lib/security/ai-guard";
vi.mock("../src/lib/security/ai-guard", () => ({ reserveAIRequest: vi.fn() }));
vi.mock("../src/lib/security/client-ip", () => ({
  getClientIP: () => "127.0.0.1",
}));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});
function call(description = "GPT-6.2 Sol for support chats") {
  return POST(
    new Request("https://example.invalid", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ description }),
    }),
  );
}
function setup() {
  vi.stubEnv("AI_FREE_ONLY", "true");
  vi.stubEnv("AI_CHAT_URL", "https://example.invalid/chat");
  vi.stubEnv("AI_CHAT_KEY", "dummy");
  vi.stubEnv("AI_CHAT_MODEL", "dummy");
  vi.stubEnv("AI_MAX_REQUEST_MICROUSD", "100");
  vi.stubGlobal("fetch", vi.fn());
}
it("rejects oversized descriptions before reservation", async () => {
  setup();
  expect((await call("x".repeat(4001))).status).toBe(400);
  expect(reserveAIRequest).not.toHaveBeenCalled();
});
it("keeps cloud off by default", async () => {
  setup();
  vi.stubEnv("AI_FREE_ONLY", "");
  expect((await call()).status).toBe(503);
  expect(fetch).not.toHaveBeenCalled();
});
it("blocks over quota before inference", async () => {
  setup();
  vi.mocked(reserveAIRequest).mockResolvedValue({
    allowed: false,
    reason: "MINUTE_LIMIT",
  });
  expect((await call()).status).toBe(429);
  expect(fetch).not.toHaveBeenCalled();
});
it("routes validated results for review", async () => {
  setup();
  vi.mocked(reserveAIRequest).mockResolvedValue({
    allowed: true,
    reason: "OK",
  });
  const data = {
    warnings: [],
    workloads: [
      {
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
      },
    ],
  };
  vi.mocked(fetch).mockResolvedValue(
    Response.json({
      choices: [
        { finish_reason: "stop", message: { content: JSON.stringify(data) } },
      ],
    }),
  );
  expect(await (await call()).json()).toEqual({ success: true, data });
  expect(reserveAIRequest).toHaveBeenCalledWith("127.0.0.1", 100);
});

it("blocks requests when global budget is exhausted", async () => {
  setup();

  vi.mocked(reserveAIRequest).mockResolvedValue({
    allowed: false,
    reason: "GLOBAL_BUDGET_LIMIT",
  });

  expect((await call()).status).toBe(429);
  expect(fetch).not.toHaveBeenCalled();
});

it("falls back when provider quota is exhausted", async () => {
  setup();

  vi.mocked(reserveAIRequest).mockResolvedValue({
    allowed: true,
    reason: "OK",
  });

  vi.mocked(fetch).mockResolvedValue(
    new Response(null, { status: 429 })
  );

  const response = await call();
  const result = await response.json();

  expect(response.status).toBe(429);
  expect(result.success).toBe(false);
  expect(result.fallback).toBe("manual");
});

it("rejects truncated provider responses", async () => {
  setup();

  vi.mocked(reserveAIRequest).mockResolvedValue({
    allowed: true,
    reason: "OK",
  });

  vi.mocked(fetch).mockResolvedValue(
    Response.json({
      choices: [{
        finish_reason: "length",
        message: { content: "{}" },
      }],
    })
  );

  const response = await call();

  expect(response.ok).toBe(false);
  expect((await response.json()).fallback).toBe("manual");
});

it("rejects malformed provider output", async () => {
  setup();

  vi.mocked(reserveAIRequest).mockResolvedValue({
    allowed: true,
    reason: "OK",
  });

  vi.mocked(fetch).mockResolvedValue(
    Response.json({
      choices: [{
        finish_reason: "stop",
        message: { content: "Invalid JSON" },
      }],
    })
  );

  const response = await call();

  expect(response.status).toBe(422);
  expect((await response.json()).fallback).toBe("manual");
});

it("blocks requests when security checks fail", async () => {
  setup();

  vi.mocked(reserveAIRequest).mockResolvedValue({
    allowed: false,
    reason: "UNAVAILABLE",
  });

  expect((await call()).status).toBe(503);
  expect(fetch).not.toHaveBeenCalled();
});


it("handles provider authentication failure safely", async () => {
  setup();

  vi.mocked(reserveAIRequest).mockResolvedValue({
    allowed: true,
    reason: "OK",
  });

  vi.mocked(fetch).mockResolvedValue(
    new Response(null, { status: 401 })
  );

  const response = await call();
  const result = await response.json();

  expect(response.status).toBe(503);
  expect(result.success).toBe(false);
  expect(result.fallback).toBe("manual");
  expect(fetch).toHaveBeenCalledTimes(1);
});

