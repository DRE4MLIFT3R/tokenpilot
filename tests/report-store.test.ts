import { afterEach, expect, it, vi } from "vitest";
import { saveReport, readReport } from "../src/lib/reports/report-store";
import { buildPublicReport } from "../src/lib/reports/public-report";
import { MODELS } from "../src/data/models";
import { intakeExample } from "../src/lib/ai/intake-examples";
const id = "9f895702-f336-43e0-8de1-dfe7b61407bf";
const snapshot = buildPublicReport(intakeExample().workloads.map((line) => line.workload), MODELS, "Bundled test rates");
function setup() {
  vi.stubEnv("SUPABASE_URL", "https://mock-project.supabase.co");
  vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_mock");
}
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
it("reads only a matching unexpired snapshot", async () => {
  setup();
  const fetcher = vi.fn(async () => Response.json([{ snapshot }]));
  vi.stubGlobal("fetch", fetcher);
  expect(await readReport(id)).toEqual(snapshot);
  expect(fetcher).toHaveBeenCalledWith(expect.stringContaining("expires_at=gt."), expect.objectContaining({ cache: "no-store", redirect: "error" }));
});
it("rejects invalid report IDs without database traffic", async () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  expect(await readReport("../anything")).toBeNull();
  expect(fetcher).not.toHaveBeenCalled();
});
it("returns null for missing reports", async () => {
  setup();
  vi.stubGlobal("fetch", vi.fn(async () => Response.json([])));
  expect(await readReport(id)).toBeNull();
});
it("rejects malformed stored snapshots", async () => {
  setup();
  vi.stubGlobal("fetch", vi.fn(async () => Response.json([{ snapshot: { email: "unexpected" } }])));
  await expect(readReport(id)).rejects.toThrow();
});
it("calls only the restricted report creation RPC", async () => {
  setup();
  const fetcher = vi.fn(async () => Response.json({ status: "ok", id }));
  vi.stubGlobal("fetch", fetcher);
  expect(await saveReport(id, snapshot, "a".repeat(64))).toEqual({ status: "ok", id });
  expect(fetcher).toHaveBeenCalledWith("https://mock-project.supabase.co/rest/v1/rpc/save_tokenpilot_report", expect.objectContaining({ method: "POST", redirect: "error" }));
});
it("does not send privileged keys to an unexpected host", async () => {
  vi.stubEnv("SUPABASE_URL", "https://unexpected.example.invalid");
  vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_mock");
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  await expect(readReport(id)).rejects.toThrow();
  expect(fetcher).not.toHaveBeenCalled();
});
