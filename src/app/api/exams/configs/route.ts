import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";

export async function GET(request: Request) {
  const guard = await requireStudentOrAdmin(request, "exam-configs");
  if (!guard.ok) return guard.response;

  const { supabase } = guard;
  const { data: configs, error } = await supabase
    .from("exam_configs")
    .select("*")
    .eq("status", "published")
    .order("created_at", { ascending: false });

  if (error) {
    return apiError("EXAM_CONFIGS_FETCH_FAILED", error.message, 400);
  }

  return apiOk({ configs: configs ?? [] });
}
