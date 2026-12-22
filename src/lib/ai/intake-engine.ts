
import type { AIProvider } from "./client";

import {
  intakeRequestSchema,
  validateIntakeResponse,
  type IntakeResponse,
  MAX_INPUT_CHARS,
} from "./intake-schema";

import {
  buildIntakeSystemPrompt,
  buildIntakeUserPrompt,
} from "./prompts";

export class ProviderRequestError extends Error {
  constructor(public readonly status: number) {
    super("Cloud provider request failed.");
    this.name = "ProviderRequestError";
  }
}

const AI_TIMEOUT_MS = 20_000;
const MAX_RESPONSE_CHARS = 100_000;

export type IntakeResult =
  | {
      success: true;
      data: IntakeResponse;
      provider: string;
      model: string;
      latencyMs: number;
    }
  | {
      success: false;
      code:
        | "INVALID_INPUT"
        | "INVALID_OUTPUT"
        | "INCOMPLETE_WORKLOAD"
        | "TIMEOUT"
        | "PROVIDER_RATE_LIMIT"
        | "PROVIDER_ERROR";
      message: string;
      fallback: "manual";
    };

export async function extractWorkload(
  input: unknown,
  provider: AIProvider
): Promise<IntakeResult> {
  const validated = intakeRequestSchema.safeParse(input);

  if (!validated.success) {
    return {
      success: false,
      code: "INVALID_INPUT",
      message: `Enter a description of 10 to ${MAX_INPUT_CHARS.toLocaleString()} characters.`,
      fallback: "manual",
    };
  }

  const start = performance.now();
  const controller = new AbortController();

  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error("AI_TIMEOUT"));
      }, AI_TIMEOUT_MS);
    });

    const raw = await Promise.race([
      provider.generate({
        systemPrompt: buildIntakeSystemPrompt(),
        userPrompt: buildIntakeUserPrompt(
          validated.data.description
        ),
        signal: controller.signal,
      }),
      timeout,
    ]);

    if (raw.length > MAX_RESPONSE_CHARS) {
      return {
        success: false,
        code: "INVALID_OUTPUT",
        message: "AI response exceeded the allowed size.",
        fallback: "manual",
      };
    }

    let parsed: unknown;

    try {
      parsed = JSON.parse(raw);
    } catch {
      return {
        success: false,
        code: "INVALID_OUTPUT",
        message: "AI returned invalid JSON.",
        fallback: "manual",
      };
    }

    const result = validateIntakeResponse(parsed);

    if (!result.success) {
      return {
        success: false,
        code: "INVALID_OUTPUT",
        message: "AI returned an invalid workload configuration.",
        fallback: "manual",
      };
    }

    if (
      result.data.workloads.length === 0 &&
      result.data.clarifyingQuestions.length === 0
    ) {
      return {
        success: false,
        code: "INCOMPLETE_WORKLOAD",
        message:
          "We couldn't identify a workload from that description. " +
          "Please use the Manual Workload Form below to enter your details.",
        fallback: "manual",
      };
    }

    return {
      success: true,
      data: result.data,
      provider: provider.name,
      model: provider.model,
      latencyMs: Math.round(performance.now() - start),
    };
  } catch (error) {
    // Handle AI request timeout.
    if (controller.signal.aborted) {
      return {
        success: false,
        code: "TIMEOUT",
        message: "AI took too long to respond.",
        fallback: "manual",
      };
    }

    // Handle provider rate limits.
    if (
      error instanceof ProviderRequestError &&
      error.status === 429
    ) {
      return {
        success: false,
        code: "PROVIDER_RATE_LIMIT",
        message: "AI usage limit reached. Try again later.",
        fallback: "manual",
      };
    }

    // Handle other provider failures without exposing credentials or prompt contents.
    console.error("[TokenPilot Gemini] non-HTTP provider failure", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return {
      success: false,
      code: "PROVIDER_ERROR",
      message: "AI is temporarily unavailable.",
      fallback: "manual",
    };
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}
