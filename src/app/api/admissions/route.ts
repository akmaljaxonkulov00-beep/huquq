import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";

export async function GET(request: Request) {
  const guard = await requireStudentOrAdmin(request, "admissions");
  if (!guard.ok) return guard.response;

  const { supabase } = guard;
  const { data: universities, error } = await supabase
    .from("universities")
    .select("*, university_programs(*, admission_requirements(*))")
    .eq("status", "published")
    .order("name", { ascending: true });

  if (error) {
    return apiError("ADMISSIONS_FETCH_FAILED", error.message, 400);
  }

  return apiOk({ universities: universities ?? [] });
}
