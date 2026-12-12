import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";

export async function GET(request: Request) {
  const guard = await requireStudentOrAdmin(request, "kazus-list");
  if (!guard.ok) return guard.response;

  const { user, supabase } = guard;
  const [{ data: cases, error }, { data: attempts }] = await Promise.all([
    supabase
      .from("case_scenarios")
      .select("id, title, topic, difficulty, facts, question_prompt, rubric, verified_articles, source_name, is_demo, created_at")
      .eq("status", "published")
      .order("created_at", { ascending: false }),
    supabase
      .from("case_attempts")
      .select("*, case_scenarios(title, topic, difficulty)")
      .eq("user_id", user.userId)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  if (error) {
    return apiError("KAZUS_FETCH_FAILED", error.message, 400);
  }

  return apiOk({
    cases: cases ?? [],
    attempts: attempts ?? [],
  });
}
