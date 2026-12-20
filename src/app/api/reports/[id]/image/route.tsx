import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { readReport } from "../../../../../lib/reports/report-store";
import { compactReportMoney as money } from "../../../../../lib/reports/public-report";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const report = await readReport(id).catch(() => null);
  if (!report) return new Response("Report unavailable", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px", color: "#eef4f7", background: "#0b1017", fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", fontSize: 34, fontWeight: 700, color: "#6ee7b7" }}>TokenPilot</div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: 36, color: "#b9c9d4" }}>Estimated annual AI cost savings</div>
        <div style={{ display: "flex", fontSize: 100, fontWeight: 700, color: "#6ee7b7" }}>{money(report.annualSavings)}</div>
        <div style={{ display: "flex", fontSize: 28, color: "#b9c9d4" }}>{report.savingsPercentage.toFixed(1)}% potential savings across {report.lines.length} workload{report.lines.length !== 1 ? "s" : ""}</div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", paddingTop: 24, borderTop: "1px solid #334155", fontSize: 25 }}>
        <div style={{ display: "flex" }}>Current: {money(report.currentMonthlyCost)}/mo</div>
        <div style={{ display: "flex", color: "#6ee7b7" }}>Optimized: {money(report.optimizedMonthlyCost)}/mo</div>
      </div>
    </div>,
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=60" } },
  );
}
