import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireAdminUser } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { AdminAdjustXpSchema } from "@/lib/validation/schemas";
import { isValidUuid } from "@/lib/utils";
import { calculateLevelFromXp } from "@/services/gamification.service";
import { recordAdminAuditLog } from "@/services/audit.service";

const PROTECTED_PRIMARY_ADMIN_EMAIL = (
  process.env.INITIAL_ADMIN_EMAIL ?? "akmaljaxonkulov00@gmail.com"
)
  .split(",")[0]
  .trim()
  .toLowerCase();

export async function GET(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const statusFilter = searchParams.get("status");

  const db = createSupabaseAdminClient() ?? guard.supabase;
  const { data: users, error } = await db
    .from("profiles")
    .select(
      "id, full_name, email, status, xp_total, level, streak_days, last_activity_date, target_university, created_at, user_roles(role, status)"
    )
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) return apiError("ADMIN_USERS_ERROR", error.message, 400);

  const filtered = (users ?? []).filter((u) => {
    if (statusFilter && statusFilter !== "all" && u.status !== statusFilter) return false;
    if (!q) return true;
    return `${u.full_name} ${u.email} ${u.target_university ?? ""}`
      .toLowerCase()
      .includes(q);
  });

  return apiOk({ users: filtered });
}

export async function POST(request: Request) {
  // XP qo'lda tuzatish (admin bonusi yoki jarima)
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = AdminAdjustXpSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "XP ma'lumoti noto'g'ri.",
      400
    );
  }

  const { user } = guard;
  const db = createSupabaseAdminClient() ?? guard.supabase;
  const d = parsed.data;

  const { data: profile } = await db
    .from("profiles")
    .select("xp_total, email")
    .eq("id", d.userId)
    .maybeSingle();

  if (!profile) return apiError("NOT_FOUND", "Foydalanuvchi topilmadi.", 404);

  const nextTotal = Math.max(0, Number(profile.xp_total ?? 0) + d.xpDelta);
  const levelInfo = calculateLevelFromXp(nextTotal);

  await db
    .from("profiles")
    .update({ xp_total: nextTotal, level: levelInfo.level })
    .eq("id", d.userId);

  if (d.xpDelta > 0) {
    await db.from("xp_transactions").insert({
      user_id: d.userId,
      source_type: "achievement",
      idempotency_key: `admin_adjust:${d.userId}:${Date.now()}`,
      xp_amount: d.xpDelta,
      reason: `Admin tuzatish: ${d.reason}`,
      status: "confirmed",
    });
  }

  await db.from("notifications").insert({
    user_id: d.userId,
    title: d.xpDelta >= 0 ? `Sizga +${d.xpDelta} XP berildi` : "XP balansingiz yangilandi",
    body: d.reason,
    category: "achievement",
    action_url: "/gamification",
  });

  await recordAdminAuditLog(db, {
    adminUserId: user.userId,
    action: "ADJUST_USER_XP",
    entityType: "profiles",
    entityId: d.userId,
    changes: { xpDelta: d.xpDelta, newTotal: nextTotal, reason: d.reason },
  });

  return apiOk({ xpTotal: nextTotal, level: levelInfo.level });
}

export async function PATCH(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as {
    userId?: string;
    status?: "active" | "suspended";
    role?: "student" | "admin";
  } | null;

  if (!body?.userId || !isValidUuid(body.userId)) {
    return apiError("VALIDATION_ERROR", "Foydalanuvchi ID si noto'g'ri.", 400);
  }

  const { user } = guard;
  const db = createSupabaseAdminClient() ?? guard.supabase;

  const { data: targetProfile } = await db
    .from("profiles")
    .select("email")
    .eq("id", body.userId)
    .maybeSingle();

  const targetEmail = (targetProfile?.email ?? "").trim().toLowerCase();
  const isProtectedPrimaryAdmin =
    Boolean(targetEmail) && targetEmail === PROTECTED_PRIMARY_ADMIN_EMAIL;

  if (body.status === "suspended") {
    if (body.userId === user.userId) {
      return apiError("SELF_LOCK_DENIED", "O'zingizni bloklay olmaysiz.", 400);
    }
    if (isProtectedPrimaryAdmin) {
      return apiError(
        "PRIMARY_ADMIN_PROTECTED",
        "Asosiy administratorni bloklash taqiqlanadi.",
        403
      );
    }
  }

  if (body.status && ["active", "suspended"].includes(body.status)) {
    await db
      .from("profiles")
      .update({ status: body.status })
      .eq("id", body.userId);
  }

  if (body.role === "admin") {
    await db.from("user_roles").upsert(
      {
        user_id: body.userId,
        role: "admin",
        status: "active",
        assigned_by: user.userId,
      },
      { onConflict: "user_id,role" }
    );
  } else if (body.role === "student") {
    if (body.userId === user.userId || isProtectedPrimaryAdmin) {
      return apiError(
        "ADMIN_DEMOTE_DENIED",
        "Asosiy yoki joriy administratorning admin huquqini olib bo'lmaydi.",
        403
      );
    }
    await db
      .from("user_roles")
      .update({ status: "revoked" })
      .eq("user_id", body.userId)
      .eq("role", "admin");
  }

  await recordAdminAuditLog(db, {
    adminUserId: user.userId,
    action: "UPDATE_USER_ACCESS",
    entityType: "profiles",
    entityId: body.userId,
    changes: { status: body.status, role: body.role },
  });

  return apiOk({ updated: true });
}
