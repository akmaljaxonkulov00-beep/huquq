import { apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";
import { calculateLevelFromXp } from "@/services/gamification.service";

export async function GET(request: Request) {
  const guard = await requireStudentOrAdmin(request, "dashboard");
  if (!guard.ok) return guard.response;

  const { user, supabase } = guard;
  const nowIso = new Date().toISOString();

  const [
    { data: profile },
    { data: settings },
    { data: recentTests },
    { data: recentExams },
    { data: tasks },
    { data: knowledge },
    { count: dueRevisionCount },
    { data: aiSessions },
    { data: documents },
    { data: achievements },
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.userId).maybeSingle(),
    supabase.from("user_settings").select("*").eq("user_id", user.userId).maybeSingle(),
    supabase
      .from("test_attempts")
      .select("id, score_percent, correct_count, total_questions, status, created_at")
      .eq("user_id", user.userId)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("exam_sessions")
      .select("id, score_percent, correct_count, total_questions, status, created_at")
      .eq("user_id", user.userId)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("learning_tasks")
      .select("*")
      .eq("user_id", user.userId)
      .eq("is_completed", false)
      .order("due_date", { ascending: true })
      .limit(5),
    supabase
      .from("knowledge_progress")
      .select("*")
      .eq("user_id", user.userId)
      .order("mastery_score", { ascending: true }),
    supabase
      .from("revision_cards")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.userId)
      .eq("status", "active")
      .lte("next_review_at", nowIso),
    supabase
      .from("ai_sessions")
      .select("id, title, mode, status, updated_at, document_id")
      .eq("user_id", user.userId)
      .in("status", ["active", "paused"])
      .order("updated_at", { ascending: false })
      .limit(4),
    supabase
      .from("uploaded_documents")
      .select("id, title, status, page_count, created_at")
      .eq("user_id", user.userId)
      .order("created_at", { ascending: false })
      .limit(4),
    supabase
      .from("user_achievements")
      .select("id, earned_at, achievements(code, title, xp_reward)")
      .eq("user_id", user.userId),
  ]);

  const knowledgeList = knowledge ?? [];
  const readinessScore =
    knowledgeList.length > 0
      ? Math.round(
          knowledgeList.reduce((acc, k) => acc + Number(k.mastery_score ?? 0), 0) /
            knowledgeList.length
        )
      : 0;

  const weakTopics = knowledgeList.filter((k) => k.band === "weak").slice(0, 5);
  const xpTotal = Number(profile?.xp_total ?? 0);
  const levelInfo = calculateLevelFromXp(xpTotal);

  return apiOk({
    user,
    profile,
    settings,
    readinessScore,
    levelInfo,
    streakDays: profile?.streak_days ?? 0,
    dueRevisionCount: dueRevisionCount ?? 0,
    weakTopics,
    todayTasks: tasks ?? [],
    recentTests: recentTests ?? [],
    recentExams: recentExams ?? [],
    resumableAiSessions: aiSessions ?? [],
    recentDocuments: documents ?? [],
    achievements: achievements ?? [],
  });
}
