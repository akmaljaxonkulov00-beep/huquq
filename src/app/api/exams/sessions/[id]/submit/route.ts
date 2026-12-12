import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";
import { isValidUuid } from "@/lib/utils";
import { isServerDeadlineExpired } from "@/services/scoring.service";
import { finalizeExamSession } from "@/services/exam-finalize.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireStudentOrAdmin(request, "exam-submit");
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("INVALID_ID", "Imtihon sessiyasi ID si noto'g'ri.", 400);
  }

  const { user, supabase } = guard;
  const { data: session } = await supabase
    .from("exam_sessions")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!session || (session.user_id !== user.userId && user.role !== "admin")) {
    return apiError("NOT_FOUND", "Imtihon sessiyasi topilmadi.", 404);
  }

  const reason = isServerDeadlineExpired(session.deadline_at)
    ? "auto_timeout"
    : "manual";

  const result = await finalizeExamSession(supabase, session, reason);
  return apiOk(result);
}
