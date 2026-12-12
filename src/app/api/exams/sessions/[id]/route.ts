import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";
import { isValidUuid } from "@/lib/utils";
import {
  getRemainingServerSeconds,
  isServerDeadlineExpired,
  sanitizeQuestionsForActiveExam,
  type QuestionSnapshot,
} from "@/services/scoring.service";
import { finalizeExamSession } from "@/services/exam-finalize.service";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireStudentOrAdmin(request, "exam-session-detail");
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

  // Agar vaqt server deadlinega ko'ra tugagan bo'lsa, avtomatik topshiramiz
  let activeSession = session;
  if (
    activeSession.status === "in_progress" &&
    isServerDeadlineExpired(activeSession.deadline_at)
  ) {
    const fin = await finalizeExamSession(supabase, activeSession, "auto_timeout");
    if (fin.session) activeSession = fin.session;
  }

  const { data: answers } = await supabase
    .from("exam_answers")
    .select("*")
    .eq("session_id", id);

  const isCompleted = activeSession.status !== "in_progress";
  const hideAnswers =
    !isCompleted &&
    Boolean(activeSession.config_snapshot?.hide_answers_until_submit ?? true);

  const questions = sanitizeQuestionsForActiveExam(
    (activeSession.questions_snapshot ?? []) as QuestionSnapshot[],
    hideAnswers
  );

  return apiOk({
    session: {
      ...activeSession,
      questions_snapshot: undefined,
    },
    questions,
    answers: answers ?? [],
    serverNow: new Date().toISOString(),
    remainingSeconds: isCompleted
      ? 0
      : getRemainingServerSeconds(activeSession.deadline_at),
  });
}
