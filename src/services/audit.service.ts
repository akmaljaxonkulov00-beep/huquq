import type { SupabaseClient } from "@supabase/supabase-js";

export async function recordAdminAuditLog(
  supabase: SupabaseClient,
  params: {
    adminUserId: string;
    action: string;
    entityType: string;
    entityId?: string | null;
    changes?: Record<string, unknown>;
    ipAddress?: string | null;
  }
) {
  await supabase.from("admin_audit_logs").insert({
    admin_user_id: params.adminUserId,
    action: params.action,
    entity_type: params.entityType,
    entity_id: params.entityId ?? null,
    changes: params.changes ?? {},
    ip_address: params.ipAddress ?? null,
    status: "recorded",
  });
}
