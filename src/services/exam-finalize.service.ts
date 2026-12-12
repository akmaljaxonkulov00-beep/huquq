import type { SupabaseClient } from "@supabase/supabase-js";
import {
  gradeQuestions,
  type QuestionSnapshot,
  type ScoringRules,
} from "@/services/scoring.service";
import {
  awardVerifiedXp,
  updateKnowledgeProgressForTopics,
} from "@/services/xp-ledger.service";

export async function finalizeExamSession(
  supabase: SupabaseClient,
  session: {
    id: string;
    user_id: string;
    config_snapshot: { scoring_rules?: ScoringRules };
    questions_snapshot: QuestionSnapshot[];
    status: string;
    is_immutable: boolean;
  },
  reason: "manual" | "auto_timeout"
) {
  if (session.is_immutable || session.status !== "in_progress") {
    return { alreadyFinalized: true, session };
  }

  const { data: answers } = await supabase
    .from("exam_answers")
    .select("question_id, selected_option_ids")
    .eq("session_id", session.id);

  const answerMap = new Map<string, string[]>();
  for (const a of answers ?? []) {
    answerMap.set(
      a.question_id,
      Array.isArray(a.selected_option_ids) ? (a.selected_option_ids as string[]) : []
    );
  }

  const questions = session.questions_snapshot ?? [];
  const rules: ScoringRules = session.config_snapshot?.scoring_rules ?? {
    correct_points: 1,
    wrong_points: 0,
    unanswered_points: 0,
  };

  const graded = gradeQuestions(questions, answerMap, rules);

  for (const q of questions) {
    const res = graded.answerResults[q.id];
    if (res?.isAnswered) {
      await supabase
        .from("exam_answers")
        .update({ is_correct: res.isCorrect, status: "final" })
        .eq("session_id", session.id)
        .eq("question_id", q.id);
    }
  }

  const finalStatus = reason === "auto_timeout" ? "auto_submitted" : "submitted";

  const { data: updated } = await supabase
    .from("exam_sessions")
    .update({
      submitted_at: new Date().toISOString(),
      submission_reason: reason,
      total_questions: graded.totalQuestions,
      correct_count: graded.correctCount,
      wrong_count: graded.wrongCount,
      unanswered_count: graded.unansweredCount,
      raw_score: graded.rawScore,
      score_percent: graded.scorePercent,
      topic_breakdown: graded.topicBreakdown,
      is_immutable: true,
      status: finalStatus,
    })
    .eq("id", session.id)
    .eq("is_immutable", false)
    .select("*")
    .single();

  await updateKnowledgeProgressForTopics(
    supabase,
    session.user_id,
    graded.topicBreakdown
  );

  const { xpAwarded } = await awardVerifiedXp(supabase, {
    userId: session.user_id,
    sourceType: "exam",
    sourceId: session.id,
    idempotencyKey: `exam:${session.id}`,
    scorePercent: graded.scorePercent,
    questionCount: graded.totalQuestions,
    reason: `Exam Simulator yakunlandi (${graded.scorePercent}%)`,
  });

  return { alreadyFinalized: false, session: updated, graded, xpAwarded };
}
