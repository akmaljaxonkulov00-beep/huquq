import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireAdminUser } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { AdminNotificationSchema } from "@/lib/validation/schemas";
import { isValidUuid } from "@/lib/utils";
import { recordAdminAuditLog } from "@/services/audit.service";

export async function GET(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const db = createSupabaseAdminClient() ?? guard.supabase;
  const { data, error } = await db
    .from("notifications")
    .select("*, profiles:user_id(full_name, email)")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) return apiError("ADMIN_NOTIFICATIONS_ERROR", error.message, 400);
  return apiOk({ notifications: data ?? [] });
}

export async function POST(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = AdminNotificationSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Bildirishnoma ma'lumotlari noto'g'ri.",
      400
    );
  }

  const { user } = guard;
  const db = createSupabaseAdminClient() ?? guard.supabase;
  const d = parsed.data;

  if (d.broadcast) {
    const { data: users } = await db
      .from("profiles")
      .select("id")
      .eq("status", "active");

    const targets = (users ?? []).map((u) => ({
      user_id: u.id,
      title: d.title,
      body: d.body,
      category: d.category,
      action_url: d.actionUrl || null,
      status: "active",
    }));

    if (targets.length === 0) {
      return apiError("NO_USERS", "Yuborish uchun faol foydalanuvchi topilmadi.", 400);
    }

    const { error } = await db.from("notifications").insert(targets);
    if (error) return apiError("NOTIFICATION_SEND_FAILED", error.message, 400);

    await recordAdminAuditLog(db, {
      adminUserId: user.userId,
      action: "BROADCAST_NOTIFICATION",
      entityType: "notifications",
      changes: { title: d.title, recipients: targets.length },
    });

    return apiOk({ sentCount: targets.length }, 201);
  }

  if (!d.userId) {
    return apiError(
      "VALIDATION_ERROR",
      "Foydalanuvchini tanlang yoki 'Barchaga yuborish' belgisini yoqing.",
      400
    );
  }

  const { data: created, error } = await db
    .from("notifications")
    .insert({
      user_id: d.userId,
      title: d.title,
      body: d.body,
      category: d.category,
      action_url: d.actionUrl || null,
      status: "active",
    })
    .select("*")
    .single();

  if (error) return apiError("NOTIFICATION_SEND_FAILED", error.message, 400);

  await recordAdminAuditLog(db, {
    adminUserId: user.userId,
    action: "SEND_NOTIFICATION",
    entityType: "notifications",
    entityId: created.id,
    changes: { userId: d.userId, title: d.title },
  });

  return apiOk({ sentCount: 1, notification: created }, 201);
}

export async function DELETE(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") ?? "";
  if (!isValidUuid(id)) {
    return apiError("VALIDATION_ERROR", "Bildirishnoma ID si noto'g'ri.", 400);
  }

  const { user } = guard;
  const db = createSupabaseAdminClient() ?? guard.supabase;
  const { error } = await db.from("notifications").delete().eq("id", id);
  if (error) return apiError("NOTIFICATION_DELETE_FAILED", error.message, 400);

  await recordAdminAuditLog(db, {
    adminUserId: user.userId,
    action: "DELETE_NOTIFICATION",
    entityType: "notifications",
    entityId: id,
  });

  return apiOk({ deleted: true });
}
