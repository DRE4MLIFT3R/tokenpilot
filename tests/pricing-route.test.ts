import { afterEach, expect, it, vi } from "vitest";
import { connection } from "next/server";
import { GET } from "../src/app/api/pricing/route";

vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("waits for a request before evaluating the pricing fallback", async () => {
  vi.stubEnv("SUPABASE_URL", "");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "");
  vi.stubGlobal("fetch", vi.fn());
  const response = await GET();
  expect(connection).toHaveBeenCalledOnce();
  expect(fetch).not.toHaveBeenCalled();
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.json()).toEqual({ rates: {}, reason: "Database not configured" });
});

it("returns mocked current and historical pricing snapshots", async () => {
  vi.stubEnv("SUPABASE_URL", "https://prices.example.invalid");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "mock-publishable-key");
  const current = { rates: {}, fetched_at: "2026-12-20T00:00:00Z" };
  const previous = { rates: {}, fetched_at: "2026-12-19T00:00:00Z" };
  vi.stubGlobal("fetch", vi.fn(async () => Response.json([current, previous])));
  expect(await (await GET()).json()).toEqual({ ...current, history: [previous] });
  expect(fetch).toHaveBeenCalledOnce();
});

it("keeps bundled pricing available when fetching fails", async () => {
  vi.stubEnv("SUPABASE_URL", "https://prices.example.invalid");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "mock-publishable-key");
  vi.stubGlobal("fetch", vi.fn(async () => { throw Error("Offline"); }));
  expect(await (await GET()).json()).toEqual({ rates: {}, reason: "Pricing temporarily unavailable" });
});
