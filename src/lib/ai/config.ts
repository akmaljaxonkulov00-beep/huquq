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
  gemini: "gemini-2.5-flash",
  groq: "llama-3.3-70b-versatile",
  none: "",
};

export const MINOR_SAFE_EDUCATIONAL_GUARDRAIL = `YOSH VA TA'LIM XAVFSIZLIGI QOIDASI:
- Platformadan 18 yoshga to'lmagan abituriyentlar ham foydalanadi.
- Faqat huquqiy ta'lim va imtihonga tayyorgarlik doirasida akademik, xavfsiz, hurmatli va yoshga mos o'zbek tilida javob ber.
- Zararli, zo'ravonlikni targ'ib qiluvchi, noqonuniy harakatlarga yo'l ko'rsatuvchi yoki yoshga nomunosib kontent yaratma.`;

export function getAIModelConfig(): AIModelConfig {
  const env = getServerEnv();
  return {
    provider: env.aiProvider,
    chatModel: env.aiChatModel || DEFAULT_CHAT_MODELS[env.aiProvider] || "",
    temperature: 0.2,
    maxTokens: 1600,
    timeoutMs: env.aiTimeoutMs,
    maxRetries: env.aiMaxRetries,
    complianceRestricted: isAiProviderRestrictedForMinors(env.aiProvider),
  };
}

export function logAISafeEvent(params: {
  event: "ai_request_ok" | "ai_request_error" | "ai_compliance_blocked";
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
