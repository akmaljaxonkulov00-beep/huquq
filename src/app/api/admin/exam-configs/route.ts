import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireAdminUser } from "@/lib/auth/guards";
import { AdminExamConfigSchema } from "@/lib/validation/schemas";
import { recordAdminAuditLog } from "@/services/audit.service";

export async function GET(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const { supabase } = guard;
  const { data, error } = await supabase
    .from("exam_configs")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) return apiError("ADMIN_EXAM_CONFIGS_ERROR", error.message, 400);
  return apiOk({ configs: data ?? [] });
}

export async function POST(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = AdminExamConfigSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Konfiguratsiya noto'g'ri.",
      400
    );
  }

  const { user, supabase } = guard;
  const d = parsed.data;

  const { data: created, error } = await supabase
    .from("exam_configs")
    .insert({
      title: d.title,
      exam_type: d.examType,
      description: d.description,
      question_count: d.questionCount,
      duration_minutes: d.durationMinutes,
      passing_score_percent: d.passingScorePercent,
      scoring_rules: d.scoringRules,
      allowed_question_types: d.allowedQuestionTypes,
      max_attempts_per_user: d.maxAttemptsPerUser ?? null,
      hide_answers_until_submit: d.hideAnswersUntilSubmit,
      is_official_verified: d.isOfficialVerified,
      official_source_url: d.officialSourceUrl ?? null,
      is_demo: d.isDemo,
      status: d.status,
    })
    .select("*")
    .single();

  if (error || !created) {
    return apiError("ADMIN_EXAM_CONFIG_CREATE_FAILED", error?.message ?? "Xatolik", 400);
  }

  await recordAdminAuditLog(supabase, {
    adminUserId: user.userId,
    action: "CREATE_EXAM_CONFIG",
    entityType: "exam_configs",
    entityId: created.id,
    changes: { title: d.title, questionCount: d.questionCount },
  });

  return apiOk({ config: created }, 201);
}
