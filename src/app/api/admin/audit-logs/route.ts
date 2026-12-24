import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireAdminUser } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const actionFilter = searchParams.get("action");
  const entityFilter = searchParams.get("entity");

  const db = createSupabaseAdminClient() ?? guard.supabase;
  let query = db
    .from("admin_audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  if (actionFilter && actionFilter !== "all") query = query.eq("action", actionFilter);
  if (entityFilter && entityFilter !== "all") query = query.eq("entity_type", entityFilter);

  const { data: logs, error } = await query;
  if (error) return apiError("AUDIT_LOGS_ERROR", error.message, 400);

  const filtered = (logs ?? []).filter((l) => {
    if (!q) return true;
    return `${l.action} ${l.entity_type} ${l.admin_user_id} ${JSON.stringify(l.changes ?? {})}`
      .toLowerCase()
      .includes(q);
  });

  return apiOk({ logs: filtered });
}
