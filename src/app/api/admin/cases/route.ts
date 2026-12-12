import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireAdminUser } from "@/lib/auth/guards";
import { AdminCaseSchema } from "@/lib/validation/schemas";
import { recordAdminAuditLog } from "@/services/audit.service";

export async function GET(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const { supabase } = guard;
  const { data, error } = await supabase
    .from("case_scenarios")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) return apiError("ADMIN_CASES_ERROR", error.message, 400);
  return apiOk({ cases: data ?? [] });
}

export async function POST(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = AdminCaseSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Kazus ma'lumotlari noto'g'ri.",
      400
    );
  }

  const { user, supabase } = guard;
  const d = parsed.data;

  const { data: created, error } = await supabase
    .from("case_scenarios")
    .insert({
      title: d.title,
      topic: d.topic,
      difficulty: d.difficulty,
      facts: d.facts,
      question_prompt: d.questionPrompt,
      rubric: d.rubric,
      verified_articles: d.verifiedArticles,
      reference_solution: d.referenceSolution,
      source_name: d.sourceName,
      is_demo: d.isDemo,
      status: d.status,
    })
    .select("*")
    .single();

  if (error || !created) {
    return apiError("ADMIN_CASE_CREATE_FAILED", error?.message ?? "Xatolik", 400);
  }

  await recordAdminAuditLog(supabase, {
    adminUserId: user.userId,
    action: "CREATE_CASE_SCENARIO",
    entityType: "case_scenarios",
    entityId: created.id,
    changes: { title: d.title, difficulty: d.difficulty },
  });

  return apiOk({ caseScenario: created }, 201);
}
