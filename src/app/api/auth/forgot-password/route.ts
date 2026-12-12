import { apiError, apiOk, checkRateLimit } from "@/lib/security/rate-limit";
import { getPublicEnv, isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ForgotPasswordSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = checkRateLimit(`auth-forgot:${ip}`, 5, 60_000);
  if (!rl.allowed) {
    return apiError("RATE_LIMITED", "Juda ko'p so'rov. Biroz kutib qayta urinib ko'ring.", 429);
  }

  if (!isSupabaseConfigured()) {
    return apiError("SUPABASE_NOT_CONFIGURED", "Supabase Auth sozlanmagan.", 503);
  }

  const body = await request.json().catch(() => null);
  const parsed = ForgotPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Email noto'g'ri.", 400);
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return apiError("SUPABASE_UNAVAILABLE", "Server ulanishi mavjud emas.", 503);
  }

  const { appUrl } = getPublicEnv();
  const origin = new URL(request.url).origin || appUrl;
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/api/auth/callback?next=/auth/reset-password`,
  });

  if (error) {
    return apiError("RESET_PASSWORD_FAILED", error.message, 400);
  }

  return apiOk({
    message: "Agar ushbu email tizimda mavjud bo'lsa, parolni tiklash havolasi yuborildi.",
  });
}
