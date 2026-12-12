import type { z } from "zod";
import {
  AINotConfiguredError,
  AIProviderComplianceError,
  getAIAdapter,
  getFallbackAIAdapter,
  type AICompletionRequest,
  type AIMessageInput,
} from "@/lib/ai/adapter";
import {
  logAISafeEvent,
  MINOR_SAFE_EDUCATIONAL_GUARDRAIL,
} from "@/lib/ai/config";

function withSafetyGuardrail(messages: AIMessageInput[]): AIMessageInput[] {
  const hasSystem = messages.some((m) => m.role === "system");
  if (!hasSystem) {
    return [{ role: "system", content: MINOR_SAFE_EDUCATIONAL_GUARDRAIL }, ...messages];
  }
  return messages.map((m, idx) =>
    m.role === "system" && idx === 0
      ? { ...m, content: `${m.content}\n\n${MINOR_SAFE_EDUCATIONAL_GUARDRAIL}` }
      : m
  );
}

/**
 * Barcha AI modullari uchun yagona kirish nuqtasi (AI Service).
 * Asosiy provayder xato qaytarsa va AI_FALLBACK_PROVIDER sozlangan bo'lsa, avtomatik zaxira provayderga o'tadi.
 */
export async function generateStructuredAIResponse<T>(
  request: AICompletionRequest,
  schema: z.ZodType<T>
): Promise<{ data: T; usageTokens: number; provider: string; model: string }> {
  const guardedRequest: AICompletionRequest = {
    ...request,
    messages: withSafetyGuardrail(request.messages),
  };

  const primary = getAIAdapter();
  const fallback = getFallbackAIAdapter();

  if (primary.isAvailable()) {
    try {
      return await primary.generateStructured(guardedRequest, schema);
    } catch (err) {
      if (err instanceof AIProviderComplianceError) {
        throw err;
      }
      if (fallback && fallback.isAvailable()) {
        logAISafeEvent({
          event: "ai_fallback_triggered",
          provider: fallback.providerName,
          reason: err instanceof Error ? err.message : "primary_failed",
        });
        return fallback.generateStructured(guardedRequest, schema);
      }
      throw err;
    }
  }

  if (fallback && fallback.isAvailable()) {
    return fallback.generateStructured(guardedRequest, schema);
  }

  if (primary.providerName !== "none") {
    return primary.generateStructured(guardedRequest, schema);
  }

  throw new AINotConfiguredError();
}
