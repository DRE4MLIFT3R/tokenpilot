
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";

const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
const key = process.env.SUPABASE_SECRET_KEY;

if (!url || !key) {
  throw new Error("Missing database configuration");
}

const testHash = randomBytes(32).toString("hex");

async function reserve() {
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
        p_cost_microusd: 1,
      }),
      signal: AbortSignal.timeout(10000),
    }
  );

  if (!response.ok) {
    throw new Error(`Database HTTP ${response.status}`);
  }

  return response.json();
}

if (new Date().getUTCSeconds() > 40) {
  console.log("Run again early in the next minute.");
  process.exit(1);
}

console.log("Testing 10 simultaneous requests...\n");

const results = await Promise.all(
  Array.from({ length: 10 }, () => reserve())
);

const allowed = results.filter(
  (result) => result.allowed === true
);

const blocked = results.filter(
  (result) =>
    result.allowed === false &&
    result.reason === "MINUTE_LIMIT"
);

console.log("Total requests:", results.length);
console.log("Allowed:", allowed.length);
console.log("Blocked:", blocked.length);

assert.equal(allowed.length, 5);
assert.equal(blocked.length, 5);

console.log("\nConcurrent rate limit test: PASS");
console.log("No AI API calls were made.");
