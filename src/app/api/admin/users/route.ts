import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireAdminUser } from "@/lib/auth/guards";
import { isValidUuid } from "@/lib/utils";
import { recordAdminAuditLog } from "@/services/audit.service";

export async function GET(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const { supabase } = guard;
  const { data: users, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, status, xp_total, level, created_at, user_roles(role, status)")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) return apiError("ADMIN_USERS_ERROR", error.message, 400);
  return apiOk({ users: users ?? [] });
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

  const { user, supabase } = guard;

  if (body.status) {
    await supabase
      .from("profiles")
      .update({ status: body.status })
      .eq("id", body.userId);
  }

  if (body.role) {
    await supabase
      .from("user_roles")
      .upsert(
        {
          user_id: body.userId,
          role: body.role,
          status: "active",
          assigned_by: user.userId,
        },
        { onConflict: "user_id,role" }
      );
  }

  await recordAdminAuditLog(supabase, {
    adminUserId: user.userId,
    action: "UPDATE_USER_ACCESS",
    entityType: "profiles",
    entityId: body.userId,
    changes: { status: body.status, role: body.role },
  });

  return apiOk({ updated: true });
}
