import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";
import { CreateSmartTestSchema } from "@/lib/validation/schemas";

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export async function GET(request: Request) {
  const guard = await requireStudentOrAdmin(request, "tests-list");
  if (!guard.ok) return guard.response;

  const { user, supabase } = guard;

  const [{ data: questions }, { data: attempts }, { data: mistakeCards }] =
    await Promise.all([
      supabase
        .from("question_bank")
        .select("id, subject, section, topic, difficulty, is_demo")
        .eq("status", "published"),
      supabase
        .from("test_attempts")
        .select("*, tests(title, subject, section, topic, difficulty, is_mistake_review)")
        .eq("user_id", user.userId)
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("revision_cards")
        .select("id, source_question_id, topic, front_text")
        .eq("user_id", user.userId)
        .eq("source_type", "mistake")
        .neq("status", "archived"),
    ]);

  const sections = Array.from(new Set((questions ?? []).map((q) => q.section)));
  const topics = Array.from(new Set((questions ?? []).map((q) => q.topic)));

  return apiOk({
    availableQuestionCount: (questions ?? []).length,
    sections,
    topics,
    attempts: attempts ?? [],
    mistakeBankCount: (mistakeCards ?? []).length,
  });
}

export async function POST(request: Request) {
  const guard = await requireStudentOrAdmin(request, "tests-create");
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = CreateSmartTestSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Test parametrlari noto'g'ri.",
      400
    );
  }

  const { user, supabase } = guard;
  const d = parsed.data;

  let candidateIds: string[] | null = null;
  if (d.mistakesOnly) {
    const { data: cards } = await supabase
      .from("revision_cards")
      .select("source_question_id")
      .eq("user_id", user.userId)
      .eq("source_type", "mistake")
      .not("source_question_id", "is", null);

    candidateIds = Array.from(
      new Set(
        (cards ?? [])
          .map((c) => c.source_question_id)
          .filter((id): id is string => Boolean(id))
      )
    );

    if (candidateIds.length === 0) {
      return apiError(
        "NO_MISTAKES_FOUND",
        "Shaxsiy xatolar bankida hozircha savollar yo'q.",
        400
      );
    }
  }

  let query = supabase
    .from("question_bank")
    .select("*")
    .eq("status", "published")
    .eq("subject", d.subject);

  if (d.section) query = query.eq("section", d.section);
  if (d.topic) query = query.eq("topic", d.topic);
  if (d.difficulty !== "mixed") query = query.eq("difficulty", d.difficulty);
  if (candidateIds) query = query.in("id", candidateIds);

  const { data: pool, error: poolErr } = await query;
  if (poolErr) {
    return apiError("QUESTION_POOL_ERROR", poolErr.message, 400);
  }

  const available = pool ?? [];
  if (available.length === 0) {
    return apiError(
      "NO_QUESTIONS_MATCH",
      "Tanlangan filtrlar bo'yicha savollar topilmadi.",
      404
    );
  }

  const orderedPool = d.shuffleQuestions ? shuffleArray(available) : available;
  const selected = orderedPool.slice(0, Math.min(d.questionCount, orderedPool.length));

  const title =
    d.title ||
    (d.mistakesOnly
      ? "Xatolar ustida ishlash testi"
      : d.topic
        ? `${d.topic} — Smart Test`
        : `${d.subject} — Smart Test`);

  const { data: testRow, error: testErr } = await supabase
    .from("tests")
    .insert({
      user_id: user.userId,
      title,
      subject: d.subject,
      section: d.section ?? null,
      topic: d.topic ?? null,
      difficulty: d.difficulty,
      question_count: selected.length,
      time_limit_minutes: d.timeLimitMinutes ?? null,
      shuffle_questions: d.shuffleQuestions,
      shuffle_options: d.shuffleOptions,
      is_mistake_review: d.mistakesOnly,
      status: "published",
    })
    .select("*")
    .single();

  if (testErr || !testRow) {
    return apiError("TEST_CREATE_FAILED", testErr?.message ?? "Xatolik", 500);
  }

  const testQuestionsRows = selected.map((q, idx) => {
    const rawOptions = Array.isArray(q.options)
      ? (q.options as Array<{ id: string; text: string }>)
      : [];
    const options = d.shuffleOptions ? shuffleArray(rawOptions) : rawOptions;

    return {
      test_id: testRow.id,
      question_id: q.id,
      order_index: idx,
      question_snapshot: {
        id: q.id,
        subject: q.subject,
        section: q.section,
        topic: q.topic,
        difficulty: q.difficulty,
        question_type: q.question_type,
        prompt: q.prompt,
        options,
        correct_option_ids: q.correct_option_ids,
        explanation: q.explanation,
        source_name: q.source_name,
        article_ref: q.article_ref,
      },
    };
  });

  await supabase.from("test_questions").insert(testQuestionsRows);

  const deadlineAt = d.timeLimitMinutes
    ? new Date(Date.now() + d.timeLimitMinutes * 60_000).toISOString()
    : null;

  const { data: attemptRow, error: attemptErr } = await supabase
    .from("test_attempts")
    .insert({
      test_id: testRow.id,
      user_id: user.userId,
      deadline_at: deadlineAt,
      total_questions: selected.length,
      unanswered_count: selected.length,
      status: "in_progress",
    })
    .select("*")
    .single();

  if (attemptErr || !attemptRow) {
    return apiError("ATTEMPT_CREATE_FAILED", attemptErr?.message ?? "Xatolik", 500);
  }

  return apiOk({ attemptId: attemptRow.id, testId: testRow.id }, 201);
}
