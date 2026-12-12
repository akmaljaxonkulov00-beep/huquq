export type AIProviderName = "openai" | "gemini" | "anthropic" | "groq" | "none";
export type AIMinorComplianceMode = "strict" | "adult_only";

/**
 * Amaldagi provayder shartlari bo'yicha:
 * - Self-serve Gemini API (AI Studio): 18 yoshdan kichiklar kirishi mumkin bo'lgan ilovalar uchun taqiqlangan.
 * - GroqCloud standart shartlari: 18+ foydalanuvchilar uchun cheklangan.
 * - OpenAI va Anthropic Commercial API: voyaga yetmaganlar (13+) uchun o'quv/EdTech ilovalarida
 *   tegishli himoya va filtrlar bilan foydalanishga ruxsat etiladi.
 */
export const MINOR_RESTRICTED_PROVIDERS: ReadonlySet<AIProviderName> = new Set([
  "gemini",
  "groq",
]);

export function getPublicEnv() {
  return {
    appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
    googleOAuthEnabled: process.env.NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED === "true",
  };
}

export function getServerEnv() {
  const pub = getPublicEnv();
  const complianceRaw = (
    process.env.AI_MINOR_COMPLIANCE_MODE ?? "strict"
  ).toLowerCase();
  const aiMinorComplianceMode: AIMinorComplianceMode =
    complianceRaw === "adult_only" ? "adult_only" : "strict";

  return {
    ...pub,
    supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
    aiMinorComplianceMode,
    aiProvider: (process.env.AI_PROVIDER ?? "none").toLowerCase() as AIProviderName,
    aiChatModel: process.env.AI_CHAT_MODEL ?? "",
    aiEmbeddingModel: process.env.AI_EMBEDDING_MODEL ?? "",
    openaiApiKey: process.env.OPENAI_API_KEY ?? "",
    geminiApiKey: process.env.GEMINI_API_KEY ?? "",
    anthropicApiKey: process.env.ANTHROPIC_API_KEY ?? "",
    groqApiKey: process.env.GROQ_API_KEY ?? "",
    aiTimeoutMs: Number(process.env.AI_TIMEOUT_MS ?? 25000),
    aiMaxRetries: Number(process.env.AI_MAX_RETRIES ?? 2),
    materialsBucket: process.env.SUPABASE_MATERIALS_BUCKET ?? "student-materials",
    maxUploadSizeMb: Number(process.env.MAX_UPLOAD_SIZE_MB ?? 10),
    maxUploadPages: Number(process.env.MAX_UPLOAD_PAGES ?? 120),
    rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS ?? 60000),
    rateLimitMaxRequests: Number(process.env.RATE_LIMIT_MAX_REQUESTS ?? 60),
    aiDailyUserTokenQuota: Number(process.env.AI_DAILY_USER_TOKEN_QUOTA ?? 120000),
  };
}

export function isSupabaseConfigured(): boolean {
  const env = getPublicEnv();
  return Boolean(env.supabaseUrl && env.supabaseAnonKey);
}

export function isSupabaseAdminConfigured(): boolean {
  const env = getServerEnv();
  return Boolean(env.supabaseUrl && env.supabaseServiceRoleKey);
}

export function isAiProviderRestrictedForMinors(
  provider: AIProviderName = getServerEnv().aiProvider
): boolean {
  const env = getServerEnv();
  return (
    env.aiMinorComplianceMode === "strict" &&
    MINOR_RESTRICTED_PROVIDERS.has(provider)
  );
}

export function isAiConfigured(): boolean {
  const env = getServerEnv();
  if (isAiProviderRestrictedForMinors(env.aiProvider)) return false;
  if (env.aiProvider === "openai") return Boolean(env.openaiApiKey);
  if (env.aiProvider === "anthropic") return Boolean(env.anthropicApiKey);
  if (env.aiProvider === "gemini") return Boolean(env.geminiApiKey);
  if (env.aiProvider === "groq") return Boolean(env.groqApiKey);
  return false;
}
