
import {
  describe,
  expect,
  it,
  vi,
  beforeEach,
  afterEach,
} from "vitest";

import {
  hashIP,
  reserveAIRequest,
} from "../src/lib/security/ai-guard";

describe("AI Security Guard", () => {
  beforeEach(() => {
    vi.stubEnv(
      "SUPABASE_URL",
      "https://example.supabase.co"
    );

    vi.stubEnv(
      "SUPABASE_SECRET_KEY",
      "test-secret-key"
    );

    vi.stubEnv(
      "AI_IP_HASH_SECRET",
      "test-secret-for-hashing-ip-addresses"
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("hashes IP addresses securely", () => {
    const hash = hashIP("127.0.0.1");

    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).not.toBe("127.0.0.1");
  });

  it("produces consistent hashes for the same IP", () => {
    expect(hashIP("127.0.0.1"))
      .toBe(hashIP("127.0.0.1"));
  });

  it("produces different hashes for different IPs", () => {
    expect(hashIP("127.0.0.1"))
      .not.toBe(hashIP("127.0.0.2"));
  });

  it("rejects missing hashing secrets", () => {
    vi.stubEnv("AI_IP_HASH_SECRET", "");

    expect(() => hashIP("127.0.0.1")).toThrow();
  });

  it("rejects missing database configuration", async () => {
    vi.stubEnv("SUPABASE_SECRET_KEY", "");

    const result = await reserveAIRequest(
      "127.0.0.1",
      1000
    );

    expect(result).toMatchObject({
      allowed: false,
      reason: "SECURITY_NOT_CONFIGURED",
    });
  });

  it("rejects negative reservation amounts", async () => {
    const result = await reserveAIRequest(
      "127.0.0.1",
      -100
    );

    expect(result).toMatchObject({
      allowed: false,
      reason: "INVALID_RESERVATION",
    });
  });

  it("rejects reservations exceeding five dollars", async () => {
    const result = await reserveAIRequest(
      "127.0.0.1",
      5_000_001
    );

    expect(result).toMatchObject({
      allowed: false,
      reason: "INVALID_RESERVATION",
    });
  });

  it("accepts a successful budget reservation", async () => {
    const mockFetch = vi.fn(async () =>
      Response.json({
        allowed: true,
        reason: "OK",
        remaining_microusd: 4_999_000,
      })
    );

    vi.stubGlobal("fetch", mockFetch);

    const result = await reserveAIRequest(
      "127.0.0.1",
      1000
    );

    expect(result.allowed).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    "MINUTE_LIMIT",
    "DAILY_IP_LIMIT",
    "GLOBAL_BUDGET_LIMIT",
  ])("blocks requests with reason %s", async (reason) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          allowed: false,
          reason,
        })
      )
    );

    const result = await reserveAIRequest(
      "127.0.0.1",
      1000
    );

    expect(result).toMatchObject({
      allowed: false,
      reason,
    });
  });

  it("fails closed when the database is unavailable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("Network error");
      })
    );

    const result = await reserveAIRequest(
      "127.0.0.1",
      1000
    );

    expect(result).toMatchObject({
      allowed: false,
      reason: "SECURITY_UNAVAILABLE",
    });
  });

  it("rejects malformed database responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          unexpected: true,
        })
      )
    );

    const result = await reserveAIRequest(
      "127.0.0.1",
      1000
    );

    expect(result).toMatchObject({
      allowed: false,
      reason: "INVALID_SECURITY_RESPONSE",
    });
  });

  it("blocks unauthorized database requests", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(null, { status: 401 })
      )
    );

    const result = await reserveAIRequest(
      "127.0.0.1",
      1000
    );

    expect(result).toMatchObject({
      allowed: false,
      reason: "SECURITY_UNAVAILABLE",
    });
  });
});
