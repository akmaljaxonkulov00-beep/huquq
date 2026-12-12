import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";
import { StartExamSchema } from "@/lib/validation/schemas";
import { sanitizeQuestionsForActiveExam, type QuestionSnapshot } from "@/services/scoring.service";

export async function GET(request: Request) {
  const guard = await requireStudentOrAdmin(request, "exam-sessions-list");
  if (!guard.ok) return guard.response;

  const { user, supabase } = guard;
  const { data: sessions, error } = await supabase
    .from("exam_sessions")
    .select(
      "id, config_id, started_at, deadline_at, submitted_at, submission_reason, total_questions, correct_count, wrong_count, unanswered_count, raw_score, score_percent, status, config_snapshot"
    )
    .eq("user_id", user.userId)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    return apiError("EXAM_SESSIONS_FETCH_FAILED", error.message, 400);
  }

  return apiOk({ sessions: sessions ?? [] });
}

export async function POST(request: Request) {
  const guard = await requireStudentOrAdmin(request, "exam-sessions-start");
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = StartExamSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "Imtihon konfiguratsiyasi ID si noto'g'ri.", 400);
  }

  const { user, supabase } = guard;

  const { data: config } = await supabase
    .from("exam_configs")
    .select("*")
    .eq("id", parsed.data.configId)
    .eq("status", "published")
    .maybeSingle();

  if (!config) {
    return apiError("CONFIG_NOT_FOUND", "Tanlangan imtihon konfiguratsiyasi topilmadi.", 404);
  }

  if (config.max_attempts_per_user) {
    const { count } = await supabase
      .from("exam_sessions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.userId)
      .eq("config_id", config.id);

    if ((count ?? 0) >= config.max_attempts_per_user) {
      return apiError(
        "MAX_ATTEMPTS_REACHED",
        `Ushbu imtihon uchun maksimal urinishlar limiti (${config.max_attempts_per_user}) tugagan.`,
        403
      );
    }
  }

  const allowedTypes = Array.isArray(config.allowed_question_types)
    ? (config.allowed_question_types as string[])
    : ["single", "multiple"];

  const { data: pool } = await supabase
    .from("question_bank")
    .select("*")
    .eq("status", "published")
    .in("question_type", allowedTypes);

  const available = pool ?? [];
  if (available.length === 0) {
    return apiError(
      "EMPTY_QUESTION_BANK",
      "Imtihon uchun nashr qilingan savollar mavjud emas.",
      400
    );
  }

  // Tasodifiy aralashtirish (Fisher-Yates)
  const shuffled = [...available];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const selected = shuffled.slice(0, Math.min(config.question_count, shuffled.length));

  const questionsSnapshot: QuestionSnapshot[] = selected.map((q) => ({
    id: q.id,
    subject: q.subject,
    section: q.section,
    topic: q.topic,
    difficulty: q.difficulty,
    question_type: q.question_type,
    prompt: q.prompt,
    options: q.options,
    correct_option_ids: q.correct_option_ids,
    explanation: q.explanation,
    source_name: q.source_name,
    article_ref: q.article_ref,
  }));

  const startedAt = new Date();
  const deadlineAt = new Date(
    startedAt.getTime() + Number(config.duration_minutes) * 60_000
  );

  const { data: session, error: insertErr } = await supabase
    .from("exam_sessions")
    .insert({
      config_id: config.id,
      user_id: user.userId,
      config_snapshot: config,
      questions_snapshot: questionsSnapshot,
      started_at: startedAt.toISOString(),
      deadline_at: deadlineAt.toISOString(),
      total_questions: questionsSnapshot.length,
      unanswered_count: questionsSnapshot.length,
      status: "in_progress",
    })
    .select("*")
    .single();

  if (insertErr || !session) {
    return apiError("EXAM_START_FAILED", insertErr?.message ?? "Xatolik", 500);
  }

  return apiOk(
    {
      sessionId: session.id,
      deadlineAt: session.deadline_at,
      serverNow: new Date().toISOString(),
      questions: sanitizeQuestionsForActiveExam(
        questionsSnapshot,
        Boolean(config.hide_answers_until_submit)
      ),
    },
    201
  );
}
