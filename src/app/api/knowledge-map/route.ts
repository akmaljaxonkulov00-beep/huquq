import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";

export async function GET(request: Request) {
  const guard = await requireStudentOrAdmin(request, "knowledge-map");
  if (!guard.ok) return guard.response;

  const { user, supabase } = guard;
  const [{ data: topics, error }, { data: testHistory }, { data: examHistory }] =
    await Promise.all([
      supabase
        .from("knowledge_progress")
        .select("*")
        .eq("user_id", user.userId)
        .order("mastery_score", { ascending: true }),
      supabase
        .from("test_attempts")
        .select("id, score_percent, created_at, status")
        .eq("user_id", user.userId)
        .eq("status", "submitted")
        .order("created_at", { ascending: true })
        .limit(20),
      supabase
        .from("exam_sessions")
        .select("id, score_percent, created_at, status")
        .eq("user_id", user.userId)
        .in("status", ["submitted", "auto_submitted"])
        .order("created_at", { ascending: true })
        .limit(20),
    ]);

  if (error) {
    return apiError("KNOWLEDGE_MAP_ERROR", error.message, 400);
  }

  return apiOk({
    topics: topics ?? [],
    testHistory: testHistory ?? [],
    examHistory: examHistory ?? [],
  });
}
