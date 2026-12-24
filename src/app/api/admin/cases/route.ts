import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireAdminUser } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { AdminCaseSchema } from "@/lib/validation/schemas";
import { isValidUuid } from "@/lib/utils";
import { recordAdminAuditLog } from "@/services/audit.service";

export async function GET(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const db = createSupabaseAdminClient() ?? guard.supabase;
  const [{ data, error }, { data: recentAttempts }] = await Promise.all([
    db.from("case_scenarios").select("*").order("created_at", { ascending: false }),
    db
      .from("case_attempts")
      .select("id, user_id, case_id, total_score, max_score, status, created_at, profiles:user_id(full_name, email), case_scenarios:case_id(title)")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  if (error) return apiError("ADMIN_CASES_ERROR", error.message, 400);
  return apiOk({ cases: data ?? [], recentAttempts: recentAttempts ?? [] });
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

export async function PATCH(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const id = typeof body?.id === "string" ? body.id : "";
  if (!isValidUuid(id)) {
    return apiError("VALIDATION_ERROR", "Kazus ID si noto'g'ri.", 400);
  }

  const { user, supabase } = guard;

  if (
    body &&
    Object.keys(body).length === 2 &&
    typeof body.status === "string" &&
    ["draft", "published", "archived"].includes(body.status)
  ) {
    const { data: updated, error } = await supabase
      .from("case_scenarios")
      .update({ status: body.status })
      .eq("id", id)
      .select("*")
      .single();
    if (error) return apiError("ADMIN_CASE_UPDATE_FAILED", error.message, 400);
    await recordAdminAuditLog(supabase, {
      adminUserId: user.userId,
      action: "UPDATE_CASE_STATUS",
      entityType: "case_scenarios",
      entityId: id,
      changes: { status: body.status },
    });
    return apiOk({ caseScenario: updated });
  }

  const parsed = AdminCaseSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Kazus ma'lumotlari noto'g'ri.",
      400
    );
  }

  const d = parsed.data;
  const { data: updated, error } = await supabase
    .from("case_scenarios")
    .update({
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
    .eq("id", id)
    .select("*")
    .single();

  if (error || !updated) {
    return apiError("ADMIN_CASE_UPDATE_FAILED", error?.message ?? "Xatolik", 400);
  }

  await recordAdminAuditLog(supabase, {
    adminUserId: user.userId,
    action: "UPDATE_CASE_SCENARIO",
    entityType: "case_scenarios",
    entityId: id,
    changes: { title: d.title, status: d.status },
  });

  return apiOk({ caseScenario: updated });
}

export async function DELETE(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") ?? "";
  if (!isValidUuid(id)) {
    return apiError("VALIDATION_ERROR", "Kazus ID si noto'g'ri.", 400);
  }

  const { user, supabase } = guard;
  const { error } = await supabase.from("case_scenarios").delete().eq("id", id);
  if (error) return apiError("ADMIN_CASE_DELETE_FAILED", error.message, 400);

  await recordAdminAuditLog(supabase, {
    adminUserId: user.userId,
    action: "DELETE_CASE_SCENARIO",
    entityType: "case_scenarios",
    entityId: id,
  });

  return apiOk({ deleted: true });
}
