import {
  getServerEnv,
  isAiProviderRestrictedForMinors,
  type AIProviderName,
} from "@/lib/env";

export interface AIModelConfig {
  provider: AIProviderName;
  chatModel: string;
  temperature: number;
  maxTokens: number;
  timeoutMs: number;
  maxRetries: number;
  complianceRestricted: boolean;
}

const DEFAULT_CHAT_MODELS: Record<AIProviderName, string> = {
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-sonnet-latest",
  gemini: "gemini-flash-lite-latest",
  groq: "openai/gpt-oss-120b",
  none: "",
};

export const MINOR_SAFE_EDUCATIONAL_GUARDRAIL = `YOSH VA TA'LIM XAVFSIZLIGI QOIDASI:
- Faqat huquqiy ta'lim va imtihonga tayyorgarlik doirasida akademik, xavfsiz, hurmatli va tushunarli o'zbek tilida javob ber.
- Zararli, zo'ravonlikni targ'ib qiluvchi yoki noqonuniy harakatlarga yo'l ko'rsatuvchi kontent yaratma.`;

export function getAIModelConfig(
  providerOverride?: AIProviderName,
  isFallback = false
): AIModelConfig {
  const env = getServerEnv();
  const provider = providerOverride ?? env.aiProvider;
  const configuredModel = isFallback ? env.aiFallbackModel : env.aiChatModel;
  return {
    provider,
    chatModel: configuredModel || DEFAULT_CHAT_MODELS[provider] || "",
    temperature: 0.2,
    maxTokens: 2400,
    timeoutMs: env.aiTimeoutMs,
    maxRetries: env.aiMaxRetries,
    complianceRestricted: isAiProviderRestrictedForMinors(provider),
  };
}

export function logAISafeEvent(params: {
  event:
    | "ai_request_ok"
    | "ai_request_error"
    | "ai_compliance_blocked"
    | "ai_fallback_triggered";
  provider: string;
  model?: string;
  statusCode?: number;
  durationMs?: number;
  reason?: string;
}) {
  // Maxfiy kalitlar, foydalanuvchi matnlari yoki hujjat mazmuni hech qachon loglanmaydi
  console.info(
    JSON.stringify({
      scope: "huquqlab.ai",
      event: params.event,
      provider: params.provider,
      model: params.model ?? null,
      statusCode: params.statusCode ?? null,
      durationMs: params.durationMs ?? null,
      reason: params.reason ?? null,
      ts: new Date().toISOString(),
    })
  );
}
