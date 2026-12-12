import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";
import { isValidUuid } from "@/lib/utils";
import type { QuestionSnapshot } from "@/services/scoring.service";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireStudentOrAdmin(request, "test-attempt-detail");
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("INVALID_ID", "Urinish identifikatori noto'g'ri.", 400);
  }

  const { user, supabase } = guard;
  const { data: attempt } = await supabase
    .from("test_attempts")
    .select("*, tests(*)")
    .eq("id", id)
    .maybeSingle();

  if (!attempt || (attempt.user_id !== user.userId && user.role !== "admin")) {
    return apiError("NOT_FOUND", "Test urinishi topilmadi.", 404);
  }

  const [{ data: tQuestions }, { data: answers }] = await Promise.all([
    supabase
      .from("test_questions")
      .select("order_index, question_snapshot")
      .eq("test_id", attempt.test_id)
      .order("order_index", { ascending: true }),
    supabase.from("test_answers").select("*").eq("attempt_id", id),
  ]);

  const isSubmitted = attempt.status !== "in_progress";
  const questions = (tQuestions ?? []).map((row) => {
    const q = row.question_snapshot as QuestionSnapshot;
    if (isSubmitted) return q;
    return {
      id: q.id,
      subject: q.subject,
      section: q.section,
      topic: q.topic,
      difficulty: q.difficulty,
      question_type: q.question_type,
      prompt: q.prompt,
      options: q.options,
    };
  });

  return apiOk({
    attempt,
    questions,
    answers: answers ?? [],
  });
}
