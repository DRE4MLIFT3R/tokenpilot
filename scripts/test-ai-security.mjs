
import { randomBytes } from "node:crypto";

const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
const key = process.env.SUPABASE_SECRET_KEY;

if (!url || !key) {
  throw new Error("Missing Supabase configuration");
}

const testHash = randomBytes(32).toString("hex");

async function reserve(cost = 1) {
  const response = await fetch(
    `${url}/rest/v1/rpc/reserve_ai_request`,
    {
      method: "POST",
      headers: {
        apikey: key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        p_ip_hash: testHash,
        p_cost_microusd: cost,
      }),
      signal: AbortSignal.timeout(5000),
    }
  );

  if (!response.ok) {
    throw new Error(`Database HTTP ${response.status}`);
  }

  return response.json();
}

console.log("Testing live Supabase security...\n");

const start = new Date();

if (start.getUTCSeconds() > 45) {
  console.log("Run again early in the next minute.");
  process.exit(1);
}

for (let i = 1; i <= 6; i++) {
  const result = await reserve();

  const expected = i <= 5
    ? result.allowed === true
    : result.allowed === false &&
      result.reason === "MINUTE_LIMIT";

  console.log(
    `Request ${i}:`,
    result.reason,
    expected ? "PASS" : "FAIL"
  );

  if (!expected) {
    process.exit(1);
  }
}

const invalid = await reserve(5_000_001);

if (
  invalid.allowed !== false ||
  invalid.reason !== "INVALID_RESERVATION"
) {
  throw new Error("Invalid reservation test failed");
}

console.log("Oversized reservation: PASS");

console.log("\nLive security smoke test passed.");
console.log("No AI API calls were made.");
