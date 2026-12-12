import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import {
  getAuthenticatedContext,
  type AuthenticatedContext,
} from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, checkRateLimit } from "@/lib/security/rate-limit";

export type GuardSuccess = {
  ok: true;
  user: AuthenticatedContext;
  supabase: SupabaseClient;
};

export type GuardFailure = {
  ok: false;
  response: NextResponse;
};

export async function requireStudentOrAdmin(
  request?: Request,
  rateBucketPrefix = "api"
): Promise<GuardSuccess | GuardFailure> {
  const auth = await getAuthenticatedContext();

  if (auth.status === "unconfigured") {
    return {
      ok: false,
      response: apiError(
        "SUPABASE_NOT_CONFIGURED",
        "Ma'lumotlar bazasi va autentifikatsiya hali sozlanmagan (.env faylini tekshiring).",
        503
      ),
    };
  }

  if (auth.status === "unauthenticated") {
    return {
      ok: false,
      response: apiError("UNAUTHORIZED", "Tizimga kirish talab qilinadi.", 401),
    };
  }

  if (auth.status === "suspended") {
    return {
      ok: false,
      response: apiError(
        "ACCOUNT_SUSPENDED",
        "Hisobingiz faoliyati cheklangan. Administratorga murojaat qiling.",
        403
      ),
    };
  }

  if (request) {
    const rl = checkRateLimit(`${rateBucketPrefix}:${auth.user.userId}`);
    if (!rl.allowed) {
      return {
        ok: false,
        response: apiError(
          "RATE_LIMITED",
          "Juda ko'p so'rov yuborildi. Biroz kutib qayta urinib ko'ring.",
          429
        ),
      };
    }
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      ok: false,
      response: apiError("SUPABASE_UNAVAILABLE", "Server ulanishi mavjud emas.", 503),
    };
  }

  return { ok: true, user: auth.user, supabase };
}

export async function requireAdminUser(
  request?: Request
): Promise<GuardSuccess | GuardFailure> {
  const res = await requireStudentOrAdmin(request, "admin");
  if (!res.ok) return res;

  if (res.user.role !== "admin") {
    return {
      ok: false,
      response: apiError(
        "FORBIDDEN",
        "Ushbu amal uchun faqat administrator ruxsati talab qilinadi.",
        403
      ),
    };
  }

  return res;
}
