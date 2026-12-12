import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";
import { buildAdaptiveWeeklyTasks, type KnowledgeBand } from "@/services/learning.service";
import { isValidUuid } from "@/lib/utils";

export async function GET(request: Request) {
  const guard = await requireStudentOrAdmin(request, "learning-get");
  if (!guard.ok) return guard.response;

  const { user, supabase } = guard;
  const [{ data: learningProfile }, { data: plans }, { data: tasks }, { data: knowledge }] =
    await Promise.all([
      supabase
        .from("learning_profiles")
        .select("*")
        .eq("user_id", user.userId)
        .maybeSingle(),
      supabase
        .from("learning_plans")
        .select("*")
        .eq("user_id", user.userId)
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(1),
      supabase
        .from("learning_tasks")
        .select("*")
        .eq("user_id", user.userId)
        .order("due_date", { ascending: true }),
      supabase
        .from("knowledge_progress")
        .select("*")
        .eq("user_id", user.userId)
        .order("mastery_score", { ascending: true }),
    ]);

  return apiOk({
    learningProfile,
    activePlan: plans?.[0] ?? null,
    tasks: tasks ?? [],
    knowledgeProgress: knowledge ?? [],
  });
}

export async function POST(request: Request) {
  const guard = await requireStudentOrAdmin(request, "learning-plan-generate");
  if (!guard.ok) return guard.response;

  const { user, supabase } = guard;
  const { data: knowledge } = await supabase
    .from("knowledge_progress")
    .select("topic, mastery_score, band, attempts_count")
    .eq("user_id", user.userId);

  const topicStats = (knowledge ?? []).map((k) => ({
    topic: k.topic,
    masteryScore: Number(k.mastery_score),
    band: k.band as KnowledgeBand,
    attemptsCount: Number(k.attempts_count),
  }));

  const now = new Date();
  const weekStart = now.toISOString().slice(0, 10);
  const weekEnd = new Date(now.getTime() + 6 * 86_400_000).toISOString().slice(0, 10);

  const generated = buildAdaptiveWeeklyTasks(topicStats, now);

  // Eski aktiv rejalarni arxivlash
  await supabase
    .from("learning_plans")
    .update({ status: "archived" })
    .eq("user_id", user.userId)
    .eq("status", "active");

  const { data: plan, error: planErr } = await supabase
    .from("learning_plans")
    .insert({
      user_id: user.userId,
      title: `Haftalik tayyorgarlik rejasi (${weekStart} — ${weekEnd})`,
      week_start: weekStart,
      week_end: weekEnd,
      rationale: generated.rationale,
      status: "active",
    })
    .select("*")
    .single();

  if (planErr || !plan) {
    return apiError("PLAN_CREATE_FAILED", planErr?.message ?? "Xatolik", 500);
  }

  const taskRows = generated.tasks.map((t) => ({
    plan_id: plan.id,
    user_id: user.userId,
    topic: t.topic,
    task_type: t.taskType,
    title: t.title,
    description: t.description,
    due_date: t.dueDate,
    estimated_minutes: t.estimatedMinutes,
    status: "pending",
  }));

  const { data: createdTasks } = await supabase
    .from("learning_tasks")
    .insert(taskRows)
    .select("*");

  return apiOk({ plan, tasks: createdTasks ?? [] }, 201);
}

export async function PATCH(request: Request) {
  const guard = await requireStudentOrAdmin(request, "learning-task-update");
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as {
    taskId?: string;
    isCompleted?: boolean;
  } | null;

  if (!body?.taskId || !isValidUuid(body.taskId)) {
    return apiError("VALIDATION_ERROR", "Vazifa ID si noto'g'ri.", 400);
  }

  const { user, supabase } = guard;
  const completed = Boolean(body.isCompleted);

  const { data: updated, error } = await supabase
    .from("learning_tasks")
    .update({
      is_completed: completed,
      completed_at: completed ? new Date().toISOString() : null,
      status: completed ? "completed" : "pending",
    })
    .eq("id", body.taskId)
    .eq("user_id", user.userId)
    .select("*")
    .maybeSingle();

  if (error || !updated) {
    return apiError("TASK_UPDATE_FAILED", error?.message ?? "Vazifa topilmadi.", 404);
  }

  return apiOk({ task: updated });
}
