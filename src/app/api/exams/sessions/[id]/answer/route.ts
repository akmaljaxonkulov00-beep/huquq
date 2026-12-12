import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";
import { isValidUuid } from "@/lib/utils";
import { SaveExamAnswerSchema } from "@/lib/validation/schemas";
import { isServerDeadlineExpired } from "@/services/scoring.service";
import { finalizeExamSession } from "@/services/exam-finalize.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireStudentOrAdmin(request, "exam-save-answer");
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("INVALID_ID", "Imtihon sessiyasi ID si noto'g'ri.", 400);
  }

  const body = await request.json().catch(() => null);
  const parsed = SaveExamAnswerSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "Javob ma'lumotlari noto'g'ri.", 400);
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

  if (session.is_immutable || session.status !== "in_progress") {
    return apiError("EXAM_ALREADY_FINAL", "Imtihon yakunlangan, javobni o'zgartirib bo'lmaydi.", 409);
  }

  if (isServerDeadlineExpired(session.deadline_at)) {
    await finalizeExamSession(supabase, session, "auto_timeout");
    return apiError(
      "EXAM_DEADLINE_EXPIRED",
      "Imtihon vaqti tugadi va sessiya server tomonidan avtomatik topshirildi.",
      409
    );
  }

  const { data: existing } = await supabase
    .from("exam_answers")
    .select("*")
    .eq("session_id", id)
    .eq("question_id", parsed.data.questionId)
    .maybeSingle();

  if (existing && existing.last_idempotency_key === parsed.data.idempotencyKey) {
    return apiOk({ saved: true, deduplicated: true });
  }

  const nextSelected =
    parsed.data.selectedOptionIds !== undefined
      ? Array.from(new Set(parsed.data.selectedOptionIds))
      : existing?.selected_option_ids ?? [];

  const nextFlagged =
    parsed.data.isFlagged !== undefined
      ? parsed.data.isFlagged
      : Boolean(existing?.is_flagged ?? false);

  const { error } = await supabase.from("exam_answers").upsert(
    {
      session_id: id,
      question_id: parsed.data.questionId,
      user_id: user.userId,
      selected_option_ids: nextSelected,
      is_flagged: nextFlagged,
      last_idempotency_key: parsed.data.idempotencyKey,
      status: "saved",
    },
    { onConflict: "session_id,question_id" }
  );

  if (error) {
    return apiError("EXAM_ANSWER_SAVE_FAILED", error.message, 400);
  }

  return apiOk({
    saved: true,
    questionId: parsed.data.questionId,
    isFlagged: nextFlagged,
  });
}
