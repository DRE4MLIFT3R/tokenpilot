import { afterEach, expect, it, vi } from "vitest";
import { POST } from "../src/app/api/reports/route";
import { saveReport, readReport } from "../src/lib/reports/report-store";
import { fetchPricingSnapshot } from "../src/lib/pricing-snapshot";
import { getClientIP } from "../src/lib/security/client-ip";
import { hashIP } from "../src/lib/security/ai-guard";
import { intakeExample } from "../src/lib/ai/intake-examples";

vi.mock("../src/lib/reports/report-store", () => ({ saveReport: vi.fn(), readReport: vi.fn() }));
vi.mock("../src/lib/pricing-snapshot", () => ({ fetchPricingSnapshot: vi.fn() }));
vi.mock("../src/lib/security/client-ip", () => ({ getClientIP: vi.fn() }));
vi.mock("../src/lib/security/ai-guard", () => ({ hashIP: vi.fn() }));
const workloads = intakeExample().workloads.map((line) => line.workload);
const id = "9f895702-f336-43e0-8de1-dfe7b61407bf";
function req(data: unknown, headers: Record<string, string> = { "Content-Type": "application/json" }) {
  return new Request("http://localhost:3000/api/reports", { method: "POST", headers, body: JSON.stringify(data) });
}
afterEach(() => vi.resetAllMocks());
function setup() {
  vi.mocked(getClientIP).mockReturnValue("127.0.0.1");
  vi.mocked(hashIP).mockReturnValue("a".repeat(64));
  vi.mocked(fetchPricingSnapshot).mockResolvedValue({ payload: { rates: {} }, cacheControl: "no-store" });
  vi.mocked(saveReport).mockResolvedValue({ status: "ok", id });
}
it("creates a report with server-calculated savings and hashed visitor", async () => {
  setup();
  const result = await POST(req({ workloads }));
  expect(result.status).toBe(201);
  const body = await result.json();
  expect(body).toMatchObject({ id, annualSavings: expect.any(Number) });
  const saved = vi.mocked(saveReport).mock.calls[0];
  expect(saved[1].annualSavings).toBe(body.annualSavings);
  expect(saved[1].lines[0].workload).toEqual(workloads[0]);
  expect(saved[2]).toBe("a".repeat(64));
  expect(hashIP).toHaveBeenCalledWith("report:127.0.0.1");
  expect(readReport).not.toHaveBeenCalled();
});
it("rejects oversized bodies, invalid content types and extra data", async () => {
  setup();
  expect((await POST(req({ workloads, email: "user@example.invalid" }))).status).toBe(400);
  expect((await POST(req({ workloads, text: "x".repeat(24001) }))).status).toBe(400);
  expect((await POST(req({ workloads }, { "Content-Type": "text/plain" }))).status).toBe(415);
  expect(saveReport).not.toHaveBeenCalled();
  expect(fetchPricingSnapshot).not.toHaveBeenCalled();
});
it("rejects explicit cross-site requests", async () => {
  setup();
  expect((await POST(req({ workloads }, { "Content-Type": "application/json", Origin: "https://other.example.invalid" }))).status).toBe(403);
  expect(saveReport).not.toHaveBeenCalled();
});
it("does not write reports without client verification", async () => {
  setup();
  vi.mocked(getClientIP).mockReturnValue(null);
  expect((await POST(req({ workloads }))).status).toBe(503);
  expect(saveReport).not.toHaveBeenCalled();
});
it("returns a clear error when the storage quota is reached", async () => {
  setup();
  vi.mocked(saveReport).mockResolvedValue({ status: "limited" });
  expect((await POST(req({ workloads }))).status).toBe(429);
});
it("fails closed during database outages", async () => {
  setup();
  vi.mocked(saveReport).mockRejectedValue(new Error("sensitive internal error"));
  const result = await POST(req({ workloads }));
  expect(result.status).toBe(503);
  expect(JSON.stringify(await result.json())).not.toContain("sensitive");
});

it("accepts the browser origin matching the HTTP Host after framework URL normalization", async () => {
  setup();
  expect((await POST(req({ workloads }, {
    "Content-Type": "application/json",
    Host: "127.0.0.1:3000",
    Origin: "http://127.0.0.1:3000",
    "Sec-Fetch-Site": "same-origin",
  }))).status).toBe(201);
});
