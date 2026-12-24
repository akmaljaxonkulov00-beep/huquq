import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";
import { isValidUuid } from "@/lib/utils";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireStudentOrAdmin(request, "ai-session-detail");
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("INVALID_ID", "Sessiya identifikatori noto'g'ri.", 400);
  }

  const { user, supabase } = guard;
  const { data: session } = await supabase
    .from("ai_sessions")
    .select("*, uploaded_documents(id, title, original_filename, page_count, document_analysis(*))")
    .eq("id", id)
    .maybeSingle();

  if (!session || (session.user_id !== user.userId && user.role !== "admin")) {
    return apiError("NOT_FOUND", "Sessiya topilmadi.", 404);
  }

  const { data: messages } = await supabase
    .from("ai_messages")
    .select("*")
    .eq("session_id", id)
    .order("created_at", { ascending: true });

  return apiOk({ session, messages: messages ?? [] });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireStudentOrAdmin(request, "ai-session-update");
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("INVALID_ID", "Sessiya identifikatori noto'g'ri.", 400);
  }

  const body = (await request.json().catch(() => null)) as {
    title?: string;
    status?: "active" | "paused" | "completed" | "archived";
  } | null;

  const { user, supabase } = guard;
  const { data: session } = await supabase
    .from("ai_sessions")
    .select("id, user_id")
    .eq("id", id)
    .maybeSingle();

  if (!session || (session.user_id !== user.userId && user.role !== "admin")) {
    return apiError("NOT_FOUND", "Sessiya topilmadi.", 404);
  }

  const updates: Record<string, unknown> = {};
  if (typeof body?.title === "string" && body.title.trim().length >= 2) {
    updates.title = body.title.trim().slice(0, 160);
  }
  if (
    body?.status &&
    ["active", "paused", "completed", "archived"].includes(body.status)
  ) {
    updates.status = body.status;
  }

  const { data: updated, error } = await supabase
    .from("ai_sessions")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (error) return apiError("SESSION_UPDATE_FAILED", error.message, 400);
  return apiOk({ session: updated });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireStudentOrAdmin(request, "ai-session-delete");
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("INVALID_ID", "Sessiya identifikatori noto'g'ri.", 400);
  }

  const { user, supabase } = guard;
  const { data: session } = await supabase
    .from("ai_sessions")
    .select("id, user_id")
    .eq("id", id)
    .maybeSingle();

  if (!session || (session.user_id !== user.userId && user.role !== "admin")) {
    return apiError("NOT_FOUND", "Sessiya topilmadi.", 404);
  }

  await supabase.from("ai_sessions").delete().eq("id", id);
  return apiOk({ deleted: true });
}
