import {
  extractWorkload,
  ProviderRequestError,
} from "./intake-engine";

import { intakeRequestSchema } from "./intake-schema";
import { getClientIP } from "../security/client-ip";
import { reserveAIRequest } from "../security/ai-guard";

const GEMINI_MODEL = "gemini-3.5-flash-lite";
const GEMINI_ENDPOINT =
  `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

function fail(status: number, message: string) {
  return Response.json(
    {
      success: false,
      message,
      fallback: "manual",
    },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}

async function limited(
  body: ReadableStream<Uint8Array> | null,
  max: number,
) {
  const reader = body?.getReader();

  if (!reader) {
    throw new Error("Missing response body.");
  }

  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      size += value.length;
      if (size > max) {
        await reader.cancel();
        throw new Error("Body size limit exceeded.");
      }

      text += decoder.decode(value, { stream: true });
    }

    return JSON.parse(text + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}

export async function handleIntake(req: Request) {
  if (
    req.headers
      .get("content-type")
      ?.split(";")[0]
      .trim()
      .toLowerCase() !== "application/json"
  ) {
    return fail(415, "Send JSON.");
  }

  const input = intakeRequestSchema.safeParse(
    await limited(req.body, 26000).catch(() => null),
  );

  if (!input.success) {
    return fail(400, "Describe your workload in 10 to 4,000 characters.");
  }

  // The developer only needs to add GEMINI_API_KEY. Existing Supabase,
  // IP-hash and request-budget settings continue to protect the endpoint.
  const key = process.env.GEMINI_API_KEY;
  const { AI_FREE_ONLY, AI_MAX_REQUEST_MICROUSD } = process.env;
  const cost = Number(AI_MAX_REQUEST_MICROUSD);

  if (
    AI_FREE_ONLY !== "true" ||
    !key ||
    !Number.isSafeInteger(cost) ||
    cost < 1 ||
    cost > 5_000_000
  ) {
    return fail(
      503,
      "Gemini analysis is not configured. Use the manual form or try the example.",
    );
  }

  const ip = getClientIP(req);
  if (!ip) {
    return fail(503, "Client verification unavailable. Use the manual form.");
  }

  const reservation = await reserveAIRequest(ip, cost);
  if (!reservation.allowed || reservation.reason !== "OK") {
    const limitedByQuota = [
      "MINUTE_LIMIT",
      "DAILY_IP_LIMIT",
      "GLOBAL_BUDGET_LIMIT",
    ].includes(reservation.reason);

    return limitedByQuota
      ? fail(429, "Usage limit reached. Try later or use the manual form.")
      : fail(503, "Usage checks unavailable. Use the manual form.");
  }

  const result = await extractWorkload(input.data, {
    name: "gemini",
    model: GEMINI_MODEL,

    async generate({ signal, systemPrompt, userPrompt }) {
      const res = await fetch(GEMINI_ENDPOINT, {
        method: "POST",
        redirect: "error",
        cache: "no-store",
        signal,
        headers: {
          "x-goog-api-key": key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
          contents: [{
            role: "user",
            parts: [{ text: userPrompt }],
          }],
          generationConfig: {
            responseMimeType: "application/json",
            maxOutputTokens: 4096,
            temperature: 0.1,
          },
        }),
      });

      if (!res.ok) {
        const status = res.status;
        const errorPayload = await res.json().catch(() => null) as
          | { error?: { status?: unknown } }
          | null;
        const providerCode =
          typeof errorPayload?.error?.status === "string"
            ? errorPayload.error.status.slice(0, 80)
            : "UNKNOWN";

        console.error("[TokenPilot Gemini] upstream request failed", {
          status,
          providerCode,
        });

        throw new ProviderRequestError(status);
      }

      const payload = await limited(res.body, 150000);
      const candidate = payload?.candidates?.[0];
      const text = candidate?.content?.parts
        ?.map((part: { text?: unknown }) => part.text)
        .filter((part: unknown): part is string => typeof part === "string")
        .join("");

      if (
        candidate?.finishReason !== "STOP" ||
        typeof text !== "string" ||
        text.length === 0
      ) {
        throw new Error("Incomplete or invalid Gemini response.");
      }

      return text;
    },
  });

  if (!result.success) {
    return fail(
      result.code === "TIMEOUT"
        ? 504
        : result.code === "PROVIDER_RATE_LIMIT"
          ? 429
          : result.code === "PROVIDER_ERROR"
            ? 503
            : 422,
      result.message,
    );
  }

  return Response.json(
    { success: true, data: result.data },
    { headers: { "Cache-Control": "no-store" } },
  );
}
