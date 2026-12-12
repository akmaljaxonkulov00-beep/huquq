import { apiError, apiOk, checkRateLimit } from "@/lib/security/rate-limit";
import { isSupabaseConfigured, getPublicEnv } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { RegisterSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = checkRateLimit(`auth-register:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return apiError("RATE_LIMITED", "Juda ko'p urinish. 1 daqiqadan so'ng qayta urinib ko'ring.", 429);
  }

  if (!isSupabaseConfigured()) {
    return apiError(
      "SUPABASE_NOT_CONFIGURED",
      "Ro'yxatdan o'tish uchun Supabase muhiti sozlanmagan.",
      503
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Kiritilgan ma'lumotlar noto'g'ri.",
      400,
      parsed.error.issues
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return apiError("SUPABASE_UNAVAILABLE", "Server ulanishi mavjud emas.", 503);
  }

  const { appUrl } = getPublicEnv();
  const origin = new URL(request.url).origin || appUrl;
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${origin}/api/auth/callback`,
      data: {
        full_name: parsed.data.fullName,
      },
    },
  });

  if (error) {
    return apiError("AUTH_REGISTER_FAILED", error.message, 400);
  }

  return apiOk(
    {
      userId: data.user?.id ?? null,
      emailConfirmationRequired: !data.session,
      message: data.session
        ? "Hisob muvaffaqiyatli yaratildi."
        : "Email manzilingizga tasdiqlash havolasi yuborildi. Iltimos, pochtangizni tekshiring.",
    },
    201
  );
}
