import type { z } from "zod";
import {
  getAIAdapter,
  type AICompletionRequest,
  type AIMessageInput,
} from "@/lib/ai/adapter";
import { MINOR_SAFE_EDUCATIONAL_GUARDRAIL } from "@/lib/ai/config";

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
 * Provayderdan mustaqil adapter va yosh xavfsizligi qoidalarini birlashtiradi.
 */
export async function generateStructuredAIResponse<T>(
  request: AICompletionRequest,
  schema: z.ZodType<T>
): Promise<{ data: T; usageTokens: number; provider: string; model: string }> {
  const adapter = getAIAdapter();
  return adapter.generateStructured(
    {
      ...request,
      messages: withSafetyGuardrail(request.messages),
    },
    schema
  );
}
