import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";
import { isValidUuid } from "@/lib/utils";
import { SaveTestAnswerSchema } from "@/lib/validation/schemas";
import { isServerDeadlineExpired } from "@/services/scoring.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireStudentOrAdmin(request, "test-save-answer");
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("INVALID_ID", "Urinish identifikatori noto'g'ri.", 400);
  }

  const body = await request.json().catch(() => null);
  const parsed = SaveTestAnswerSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "Javob formati noto'g'ri.", 400);
  }

  const { user, supabase } = guard;
  const { data: attempt } = await supabase
    .from("test_attempts")
    .select("id, user_id, status, deadline_at")
    .eq("id", id)
    .maybeSingle();

  if (!attempt || (attempt.user_id !== user.userId && user.role !== "admin")) {
    return apiError("NOT_FOUND", "Test urinishi topilmadi.", 404);
  }

  if (attempt.status !== "in_progress") {
    return apiError("ATTEMPT_CLOSED", "Test allaqachon yakunlangan.", 409);
  }

  if (isServerDeadlineExpired(attempt.deadline_at)) {
    return apiError("DEADLINE_EXPIRED", "Test vaqti tugagan.", 409);
  }

  const uniqueSelected = Array.from(new Set(parsed.data.selectedOptionIds));

  const { error } = await supabase.from("test_answers").upsert(
    {
      attempt_id: id,
      question_id: parsed.data.questionId,
      user_id: user.userId,
      selected_option_ids: uniqueSelected,
      idempotency_key: parsed.data.idempotencyKey ?? null,
      status: "saved",
    },
    { onConflict: "attempt_id,question_id" }
  );

  if (error) {
    return apiError("SAVE_ANSWER_FAILED", error.message, 400);
  }

  return apiOk({ saved: true, questionId: parsed.data.questionId });
}
