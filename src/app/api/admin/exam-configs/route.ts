import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireAdminUser } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { AdminExamConfigSchema } from "@/lib/validation/schemas";
import { isValidUuid } from "@/lib/utils";
import { recordAdminAuditLog } from "@/services/audit.service";

export async function GET(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const db = createSupabaseAdminClient() ?? guard.supabase;
  const [{ data, error }, { data: recentSessions }] = await Promise.all([
    db.from("exam_configs").select("*").order("created_at", { ascending: false }),
    db
      .from("exam_sessions")
      .select("id, user_id, config_id, score_percent, correct_count, total_questions, status, submission_reason, created_at, profiles:user_id(full_name, email)")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  if (error) return apiError("ADMIN_EXAM_CONFIGS_ERROR", error.message, 400);
  return apiOk({ configs: data ?? [], recentSessions: recentSessions ?? [] });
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
      verified_at: d.isOfficialVerified ? new Date().toISOString().slice(0, 10) : null,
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

export async function PATCH(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const id = typeof body?.id === "string" ? body.id : "";
  if (!isValidUuid(id)) {
    return apiError("VALIDATION_ERROR", "Konfiguratsiya ID si noto'g'ri.", 400);
  }

  const { user, supabase } = guard;

  if (
    body &&
    Object.keys(body).length === 2 &&
    typeof body.status === "string" &&
    ["draft", "published", "archived"].includes(body.status)
  ) {
    const { data: updated, error } = await supabase
      .from("exam_configs")
      .update({ status: body.status })
      .eq("id", id)
      .select("*")
      .single();
    if (error) return apiError("ADMIN_EXAM_CONFIG_UPDATE_FAILED", error.message, 400);
    await recordAdminAuditLog(supabase, {
      adminUserId: user.userId,
      action: "UPDATE_EXAM_CONFIG_STATUS",
      entityType: "exam_configs",
      entityId: id,
      changes: { status: body.status },
    });
    return apiOk({ config: updated });
  }

  const parsed = AdminExamConfigSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Konfiguratsiya noto'g'ri.",
      400
    );
  }

  const d = parsed.data;
  const { data: updated, error } = await supabase
    .from("exam_configs")
    .update({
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
      verified_at: d.isOfficialVerified ? new Date().toISOString().slice(0, 10) : null,
      is_demo: d.isDemo,
      status: d.status,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !updated) {
    return apiError("ADMIN_EXAM_CONFIG_UPDATE_FAILED", error?.message ?? "Xatolik", 400);
  }

  await recordAdminAuditLog(supabase, {
    adminUserId: user.userId,
    action: "UPDATE_EXAM_CONFIG",
    entityType: "exam_configs",
    entityId: id,
    changes: { title: d.title, status: d.status, verified: d.isOfficialVerified },
  });

  return apiOk({ config: updated });
}

export async function DELETE(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") ?? "";
  if (!isValidUuid(id)) {
    return apiError("VALIDATION_ERROR", "Konfiguratsiya ID si noto'g'ri.", 400);
  }

  const { user, supabase } = guard;
  const { error } = await supabase.from("exam_configs").delete().eq("id", id);

  if (error) {
    if (error.code === "23503") {
      await supabase.from("exam_configs").update({ status: "archived" }).eq("id", id);
      await recordAdminAuditLog(supabase, {
        adminUserId: user.userId,
        action: "ARCHIVE_EXAM_CONFIG_FK",
        entityType: "exam_configs",
        entityId: id,
      });
      return apiOk({
        archived: true,
        message: "Bu imtihonda urinishlar borligi uchun o'chirish o'rniga arxivlandi.",
      });
    }
    return apiError("ADMIN_EXAM_CONFIG_DELETE_FAILED", error.message, 400);
  }

  await recordAdminAuditLog(supabase, {
    adminUserId: user.userId,
    action: "DELETE_EXAM_CONFIG",
    entityType: "exam_configs",
    entityId: id,
  });

  return apiOk({ deleted: true });
}
