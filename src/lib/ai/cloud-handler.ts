import { extractWorkload } from "./intake-engine";
import { intakeRequestSchema } from "./intake-schema";
import { getClientIP } from "../security/client-ip";
import { reserveAIRequest } from "../security/ai-guard";

function fail(status: number, message: string) {
  return Response.json(
    { success: false, message, fallback: "manual" },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
async function limited(body: ReadableStream<Uint8Array> | null, max: number) {
  const reader = body?.getReader();
  if (!reader) throw Error();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0,
    text = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      throw Error();
    }
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}

export async function handleIntake(req: Request) {
  if (
    req.headers.get("content-type")?.split(";")[0].trim() !== "application/json"
  )
    return fail(415, "Send JSON.");
  const input = intakeRequestSchema.safeParse(
    await limited(req.body, 26000).catch(() => null),
  );
  if (!input.success)
    return fail(400, "Describe your workload in 10–4,000 characters.");
  const {
    AI_CHAT_URL: url,
    AI_CHAT_KEY: key,
    AI_CHAT_MODEL: model,
    AI_FREE_ONLY,
    AI_MAX_REQUEST_MICROUSD,
  } = process.env;
  const cost = Number(AI_MAX_REQUEST_MICROUSD);
  if (
    AI_FREE_ONLY !== "true" ||
    !url ||
    !key ||
    !model ||
    !Number.isSafeInteger(cost) ||
    cost < 1 ||
    cost > 5000000 ||
    !/^https:\/\/[a-z0-9.-]+\/[a-zA-Z0-9._/-]+$/.test(url)
  )
    return fail(
      503,
      "Cloud analysis is off. Use the manual form or try the example.",
    );
  const ip = getClientIP(req);
  if (!ip)
    return fail(503, "Client verification unavailable. Use the manual form.");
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
    name: "cloud",
    model,
    async generate({ signal, systemPrompt, userPrompt }) {
      const res = await fetch(url, {
        method: "POST",
        redirect: "error",
        cache: "no-store",
        signal,
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          max_tokens: 4096,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
      });
      if (!res.ok) throw Error();
      const choice = (await limited(res.body, 150000))?.choices?.[0];
      if (
        choice?.finish_reason !== "stop" ||
        typeof choice.message?.content !== "string"
      )
        throw Error();
      return choice.message.content;
    },
  });
  if (!result.success)
    return fail(result.code === "TIMEOUT" ? 504 : 422, result.message);
  return Response.json(
    { success: true, data: result.data },
    { headers: { "Cache-Control": "no-store" } },
  );
}
