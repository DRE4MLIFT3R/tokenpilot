import { z } from "zod";
import { publicReportSchema, reportIdSchema, type PublicReport } from "./public-report";

function configuration() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key?.startsWith("sb_secret_") || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) {
    throw Error("Report storage unavailable");
  }
  return { url, key };
}

async function request(path: string, body?: unknown) {
  const { url, key } = configuration();
  return fetch(url + "/rest/v1/" + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
    cache: "no-store",
    redirect: "error",
  });
}
const saveResult = z.discriminatedUnion("status", [
  z.object({ status: z.literal("ok"), id: reportIdSchema }),
  z.object({ status: z.literal("limited") }),
]);

export async function saveReport(id: string, report: PublicReport, visitorHash: string) {
  const response = await request("rpc/save_tokenpilot_report", {
    p_id: reportIdSchema.parse(id),
    p_snapshot: publicReportSchema.parse(report),
    p_visitor: visitorHash,
  });
  if (!response.ok) throw Error("Report storage unavailable");
  return saveResult.parse(await response.json());
}

export async function readReport(id: string): Promise<PublicReport | null> {
  if (!reportIdSchema.safeParse(id).success) return null;
  const query = new URLSearchParams({ select: "snapshot", id: "eq." + id, expires_at: "gt." + new Date().toISOString(), limit: "1" });
  const response = await request("tokenpilot_public_reports?" + query.toString());
  if (!response.ok) throw Error("Report storage unavailable");
  const rows = z.array(z.object({ snapshot: z.unknown() })).max(1).parse(await response.json());
  if (!rows.length) return null;
  return publicReportSchema.parse(rows[0].snapshot);
}
