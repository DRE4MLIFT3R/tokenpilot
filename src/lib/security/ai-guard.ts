
import { createHmac } from "node:crypto";
import { z } from "zod";

export const DAILY_BUDGET_MICROUSD = 5_000_000;

const reservationSchema = z.object({
  allowed: z.boolean(),
  reason: z.string(),
  remaining_microusd: z.number().optional(),
});

export type ReservationResult =
  z.infer<typeof reservationSchema>;

export function hashIP(ip: string): string {
  const secret = process.env.AI_IP_HASH_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("IP hashing secret not configured");
  }

  return createHmac("sha256", secret)
    .update(ip)
    .digest("hex");
}

export async function reserveAIRequest(
  ip: string,
  costMicrousd: number
): Promise<ReservationResult> {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SECRET_KEY;

  const deny = (reason: string): ReservationResult => ({
    allowed: false,
    reason,
  });

  if (!url || !key) {
    return deny("SECURITY_NOT_CONFIGURED");
  }

  if (
    !Number.isSafeInteger(costMicrousd) ||
    costMicrousd <= 0 ||
    costMicrousd > DAILY_BUDGET_MICROUSD
  ) {
    return deny("INVALID_RESERVATION");
  }

  try {
    const response = await fetch(
      `${url}/rest/v1/rpc/reserve_ai_request`,
      {
        method: "POST",
        headers: {
          apikey: key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          p_ip_hash: hashIP(ip),
          p_cost_microusd: costMicrousd,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      }
    );

    if (!response.ok) {
      return deny("SECURITY_UNAVAILABLE");
    }

    const parsed = reservationSchema.safeParse(
      await response.json()
    );

    if (!parsed.success) {
      return deny("INVALID_SECURITY_RESPONSE");
    }

    return parsed.data;
  } catch {
    return deny("SECURITY_UNAVAILABLE");
  }
}

