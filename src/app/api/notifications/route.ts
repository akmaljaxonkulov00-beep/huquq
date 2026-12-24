import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";
import { isValidUuid } from "@/lib/utils";

export async function GET(request: Request) {
  const guard = await requireStudentOrAdmin(request, "notifications-get");
  if (!guard.ok) return guard.response;

  const { user, supabase } = guard;
  const { data: notifications, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", user.userId)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(40);

  if (error) {
    return apiError("NOTIFICATIONS_ERROR", error.message, 400);
  }

  const list = notifications ?? [];
  const unreadCount = list.filter((n) => !n.is_read).length;

  return apiOk({ notifications: list, unreadCount });
}

export async function PATCH(request: Request) {
  const guard = await requireStudentOrAdmin(request, "notifications-patch");
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as {
    id?: string;
    markAllRead?: boolean;
  } | null;

  const { user, supabase } = guard;
  const nowIso = new Date().toISOString();

  if (body?.markAllRead) {
    await supabase
      .from("notifications")
      .update({ is_read: true, read_at: nowIso })
      .eq("user_id", user.userId)
      .eq("is_read", false);
    return apiOk({ updated: true });
  }

  if (!body?.id || !isValidUuid(body.id)) {
    return apiError("VALIDATION_ERROR", "Bildirishnoma ID si noto'g'ri.", 400);
  }

  await supabase
    .from("notifications")
    .update({ is_read: true, read_at: nowIso })
    .eq("id", body.id)
    .eq("user_id", user.userId);

  return apiOk({ updated: true });
}
