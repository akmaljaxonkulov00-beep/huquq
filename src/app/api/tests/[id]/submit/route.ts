import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";
import { isValidUuid } from "@/lib/utils";
import { gradeQuestions, type QuestionSnapshot } from "@/services/scoring.service";
import {
  awardVerifiedXp,
  updateKnowledgeProgressForTopics,
} from "@/services/xp-ledger.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireStudentOrAdmin(request, "test-submit");
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("INVALID_ID", "Urinish identifikatori noto'g'ri.", 400);
  }

  const { user, supabase } = guard;
  const { data: attempt } = await supabase
    .from("test_attempts")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!attempt || (attempt.user_id !== user.userId && user.role !== "admin")) {
    return apiError("NOT_FOUND", "Test urinishi topilmadi.", 404);
  }

  if (attempt.status !== "in_progress") {
    return apiOk({ alreadySubmitted: true, attempt });
  }

  const [{ data: tQuestions }, { data: answers }] = await Promise.all([
    supabase
      .from("test_questions")
      .select("order_index, question_snapshot")
      .eq("test_id", attempt.test_id)
      .order("order_index", { ascending: true }),
    supabase.from("test_answers").select("*").eq("attempt_id", id),
  ]);

  const snapshots = (tQuestions ?? []).map(
    (r) => r.question_snapshot as QuestionSnapshot
  );
  const answerMap = new Map<string, string[]>();
  for (const a of answers ?? []) {
    answerMap.set(
      a.question_id,
      Array.isArray(a.selected_option_ids) ? (a.selected_option_ids as string[]) : []
    );
  }

  const graded = gradeQuestions(snapshots, answerMap);

  // Har bir javobning is_correct holatini yangilash
  for (const q of snapshots) {
    const res = graded.answerResults[q.id];
    if (res?.isAnswered) {
      await supabase
        .from("test_answers")
        .update({ is_correct: res.isCorrect, status: "final" })
        .eq("attempt_id", id)
        .eq("question_id", q.id);
    }
  }

  const { data: updatedAttempt, error: updateErr } = await supabase
    .from("test_attempts")
    .update({
      submitted_at: new Date().toISOString(),
      total_questions: graded.totalQuestions,
      correct_count: graded.correctCount,
      wrong_count: graded.wrongCount,
      unanswered_count: graded.unansweredCount,
      score_percent: graded.scorePercent,
      topic_breakdown: graded.topicBreakdown,
      status: "submitted",
    })
    .eq("id", id)
    .select("*")
    .single();

  if (updateErr) {
    return apiError("SUBMIT_FAILED", updateErr.message, 500);
  }

  // Xato savollarni shaxsiy xatolar bankiga (revision_cards) qo'shish
  for (const wrongId of graded.wrongQuestionIds) {
    const q = snapshots.find((s) => s.id === wrongId);
    if (!q) continue;
    const correctTexts = q.options
      .filter((o) => q.correct_option_ids.includes(o.id))
      .map((o) => o.text)
      .join("; ");

    const { data: existingCard } = await supabase
      .from("revision_cards")
      .select("id")
      .eq("user_id", user.userId)
      .eq("source_question_id", q.id)
      .maybeSingle();

    if (!existingCard) {
      await supabase.from("revision_cards").insert({
        user_id: user.userId,
        source_type: "mistake",
        source_question_id: q.id,
        topic: q.topic,
        front_text: q.prompt,
        back_text: `To'g'ri javob: ${correctTexts}\n\nIzoh: ${q.explanation}`,
        article_ref: q.article_ref ?? null,
        interval_days: 1,
      });
    }
  }

  // Bilim xaritasi va XP yangilash
  await updateKnowledgeProgressForTopics(supabase, user.userId, graded.topicBreakdown);

  const { count: priorCount } = await supabase
    .from("test_attempts")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.userId)
    .eq("test_id", attempt.test_id)
    .eq("status", "submitted");

  const { xpAwarded } = await awardVerifiedXp(supabase, {
    userId: user.userId,
    sourceType: "smart_test",
    sourceId: id,
    idempotencyKey: `smart_test:${id}`,
    scorePercent: graded.scorePercent,
    questionCount: graded.totalQuestions,
    repeatAttemptCountForSameTest: Math.max(0, (priorCount ?? 1) - 1),
    reason: `Smart Test yakunlandi (${graded.scorePercent}%)`,
  });

  return apiOk({
    attempt: updatedAttempt,
    graded,
    xpAwarded,
  });
}
