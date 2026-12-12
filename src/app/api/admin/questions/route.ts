import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireAdminUser } from "@/lib/auth/guards";
import { AdminQuestionSchema } from "@/lib/validation/schemas";
import { recordAdminAuditLog } from "@/services/audit.service";

export async function GET(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const { supabase } = guard;
  const { data, error } = await supabase
    .from("question_bank")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) return apiError("ADMIN_QUESTIONS_ERROR", error.message, 400);
  return apiOk({ questions: data ?? [] });
}

export async function POST(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = AdminQuestionSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Savol ma'lumotlari noto'g'ri.",
      400
    );
  }

  const { user, supabase } = guard;
  const d = parsed.data;

  const { data: created, error } = await supabase
    .from("question_bank")
    .insert({
      subject: d.subject,
      section: d.section,
      topic: d.topic,
      difficulty: d.difficulty,
      question_type: d.questionType,
      prompt: d.prompt,
      options: d.options,
      correct_option_ids: d.correctOptionIds,
      explanation: d.explanation,
      source_name: d.sourceName,
      article_ref: d.articleRef ?? null,
      status: d.status,
      is_demo: d.isDemo,
      created_by: user.userId,
    })
    .select("*")
    .single();

  if (error || !created) {
    return apiError("ADMIN_QUESTION_CREATE_FAILED", error?.message ?? "Xatolik", 400);
  }

  await recordAdminAuditLog(supabase, {
    adminUserId: user.userId,
    action: "CREATE_QUESTION",
    entityType: "question_bank",
    entityId: created.id,
    changes: { topic: d.topic, status: d.status },
  });

  return apiOk({ question: created }, 201);
}
