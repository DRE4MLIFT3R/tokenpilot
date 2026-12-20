import { randomUUID } from "node:crypto";
import { createReportSchema, buildPublicReport } from "../../../lib/reports/public-report";
import { saveReport } from "../../../lib/reports/report-store";
import { fetchPricingSnapshot } from "../../../lib/pricing-snapshot";
import { readPrices } from "../../../lib/live-pricing";
import { getClientIP } from "../../../lib/security/client-ip";
import { hashIP } from "../../../lib/security/ai-guard";

function reply(status: number, data: unknown) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

async function readBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw Error("Missing body");
  let count = 0;
  let text = "";
  const decoder = new TextDecoder("utf-8", { fatal: true });
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      count += chunk.value.byteLength;
      if (count > 24_000) {
        await reader.cancel();
        throw Error("Body too large");
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const type = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (type !== "application/json") return reply(415, { message: "Send JSON." });
  // Next can normalize request.url to localhost; compare the browser origin
  // with the actual HTTP Host, and reject cross-site browser requests.
  const origin = request.headers.get("origin");
  const host = request.headers.get("host") ?? new URL(request.url).host;
  let sameHost = true;
  if (origin) {
    try {
      const parsed = new URL(origin);
      sameHost = ["http:", "https:"].includes(parsed.protocol) &&
        parsed.host.toLowerCase() === host.toLowerCase();
    } catch {
      sameHost = false;
    }
  }
  if (request.headers.get("sec-fetch-site") === "cross-site" || !sameHost) {
    return reply(403, { message: "Open TokenPilot directly to share a report." });
  }
  const input = createReportSchema.safeParse(await readBody(request).catch(() => null));
  if (!input.success) return reply(400, { message: "Check the workload values." });
  const ip = getClientIP(request);
  if (!ip) return reply(503, { message: "Report sharing is temporarily unavailable." });
  try {
    // Separate report quotas from AI quotas; no model call or reservation is performed.
    const visitorHash = hashIP("report:" + ip);
    const id = randomUUID();
    const snapshot = readPrices((await fetchPricingSnapshot()).payload);
    const report = buildPublicReport(input.data.workloads, snapshot.models, snapshot.status);
    const saved = await saveReport(id, report, visitorHash);
    if (saved.status === "limited") return reply(429, { message: "Report sharing limit reached. Try later." });
    return reply(201, { id: saved.id, annualSavings: report.annualSavings });
  } catch {
    return reply(503, { message: "Could not save the public report. Your local result is unchanged." });
  }
}
