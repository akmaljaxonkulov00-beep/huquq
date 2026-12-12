import { apiError, apiOk, checkRateLimit } from "@/lib/security/rate-limit";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { LoginSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = checkRateLimit(`auth-login:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return apiError("RATE_LIMITED", "Kirish urinishlari limiti oshdi. Biroz kuting.", 429);
  }

  if (!isSupabaseConfigured()) {
    return apiError("SUPABASE_NOT_CONFIGURED", "Supabase Auth sozlanmagan.", 503);
  }

  const body = await request.json().catch(() => null);
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Noto'g'ri ma'lumot.", 400);
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return apiError("SUPABASE_UNAVAILABLE", "Server ulanishi mavjud emas.", 503);
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return apiError("INVALID_CREDENTIALS", "Email yoki parol noto'g'ri, yoki email tasdiqlanmagan.", 401);
  }

  return apiOk({
    userId: data.user.id,
    email: data.user.email,
  });
}
