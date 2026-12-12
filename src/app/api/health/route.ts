import { apiOk } from "@/lib/security/rate-limit";
import {
  getServerEnv,
  isAiConfigured,
  isAiProviderRestrictedForMinors,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/env";

export async function GET() {
  const env = getServerEnv();
  return apiOk({
    status: "operational",
    integrations: {
      supabaseConfigured: isSupabaseConfigured(),
      supabaseAdminConfigured: isSupabaseAdminConfigured(),
      aiConfigured: isAiConfigured(),
      aiProvider: env.aiProvider,
      aiFallbackProvider: env.aiFallbackProvider,
      aiMinorComplianceMode: env.aiMinorComplianceMode,
      aiMinorComplianceBlocked: isAiProviderRestrictedForMinors(env.aiProvider),
      googleOAuthEnabled: env.googleOAuthEnabled,
    },
    timestamp: new Date().toISOString(),
  });
}
