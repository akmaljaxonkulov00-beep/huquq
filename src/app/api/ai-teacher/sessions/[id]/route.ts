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
