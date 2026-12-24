import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireAdminUser } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { AdminAchievementSchema } from "@/lib/validation/schemas";
import { isValidUuid } from "@/lib/utils";
import { recordAdminAuditLog } from "@/services/audit.service";

export async function GET(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const db = createSupabaseAdminClient() ?? guard.supabase;
  const [{ data: achievements, error }, { data: leaderboard }] = await Promise.all([
    db.from("achievements").select("*").order("created_at", { ascending: false }),
    db
      .from("leaderboard_entries")
      .select("id, user_id, display_name, weekly_xp, week_start, is_visible")
      .order("weekly_xp", { ascending: false })
      .limit(50),
  ]);

  if (error) return apiError("ADMIN_ACHIEVEMENTS_ERROR", error.message, 400);
  return apiOk({ achievements: achievements ?? [], leaderboard: leaderboard ?? [] });
}

export async function POST(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = AdminAchievementSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Yutuq ma'lumotlari noto'g'ri.",
      400
    );
  }

  const { user, supabase } = guard;
  const d = parsed.data;

  const { data: created, error } = await supabase
    .from("achievements")
    .insert({
      code: d.code.toLowerCase(),
      title: d.title,
      description: d.description,
      xp_reward: d.xpReward,
      criteria: d.criteria,
      status: d.status,
    })
    .select("*")
    .single();

  if (error) return apiError("ACHIEVEMENT_CREATE_FAILED", error.message, 400);

  await recordAdminAuditLog(supabase, {
    adminUserId: user.userId,
    action: "CREATE_ACHIEVEMENT",
    entityType: "achievements",
    entityId: created.id,
    changes: { code: d.code, xpReward: d.xpReward },
  });

  return apiOk({ achievement: created }, 201);
}

export async function PATCH(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const { user } = guard;
  const db = createSupabaseAdminClient() ?? guard.supabase;

  // Reyting yozuvini yashirish/ko'rsatish
  if (
    body?.entity === "leaderboard" &&
    typeof body.id === "string" &&
    isValidUuid(body.id) &&
    typeof body.isVisible === "boolean"
  ) {
    const { error } = await db
      .from("leaderboard_entries")
      .update({ is_visible: body.isVisible })
      .eq("id", body.id);
    if (error) return apiError("LEADERBOARD_UPDATE_FAILED", error.message, 400);

    await recordAdminAuditLog(db, {
      adminUserId: user.userId,
      action: "TOGGLE_LEADERBOARD_VISIBILITY",
      entityType: "leaderboard_entries",
      entityId: body.id,
      changes: { isVisible: body.isVisible },
    });
    return apiOk({ updated: true });
  }

  const parsed = AdminAchievementSchema.safeParse(body);
  if (!parsed.success || !parsed.data.id) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.success ? "Yutuq ID si kerak." : parsed.error.issues[0]?.message ?? "Noto'g'ri ma'lumot.",
      400
    );
  }

  const d = parsed.data;
  const { data: updated, error } = await db
    .from("achievements")
    .update({
      code: d.code.toLowerCase(),
      title: d.title,
      description: d.description,
      xp_reward: d.xpReward,
      criteria: d.criteria,
      status: d.status,
    })
    .eq("id", d.id)
    .select("*")
    .single();

  if (error) return apiError("ACHIEVEMENT_UPDATE_FAILED", error.message, 400);

  await recordAdminAuditLog(db, {
    adminUserId: user.userId,
    action: "UPDATE_ACHIEVEMENT",
    entityType: "achievements",
    entityId: d.id,
    changes: { code: d.code, status: d.status },
  });

  return apiOk({ achievement: updated });
}

export async function DELETE(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") ?? "";
  if (!isValidUuid(id)) {
    return apiError("VALIDATION_ERROR", "Yutuq ID si noto'g'ri.", 400);
  }

  const { user, supabase } = guard;
  const { error } = await supabase.from("achievements").delete().eq("id", id);
  if (error) return apiError("ACHIEVEMENT_DELETE_FAILED", error.message, 400);

  await recordAdminAuditLog(supabase, {
    adminUserId: user.userId,
    action: "DELETE_ACHIEVEMENT",
    entityType: "achievements",
    entityId: id,
  });

  return apiOk({ deleted: true });
}
