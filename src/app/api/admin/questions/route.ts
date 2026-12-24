import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireAdminUser } from "@/lib/auth/guards";
import { AdminQuestionSchema } from "@/lib/validation/schemas";
import { isValidUuid } from "@/lib/utils";
import { recordAdminAuditLog } from "@/services/audit.service";

export async function GET(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const status = searchParams.get("status");
  const difficulty = searchParams.get("difficulty");
  const section = searchParams.get("section");

  const { supabase } = guard;
  let query = supabase
    .from("question_bank")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(300);

  if (status && status !== "all") query = query.eq("status", status);
  if (difficulty && difficulty !== "all") query = query.eq("difficulty", difficulty);
  if (section && section !== "all") query = query.eq("section", section);

  const { data, error } = await query;
  if (error) return apiError("ADMIN_QUESTIONS_ERROR", error.message, 400);

  const rows = (data ?? []).filter((item) => {
    if (!q) return true;
    return `${item.prompt} ${item.topic} ${item.section} ${item.source_name}`
      .toLowerCase()
      .includes(q);
  });

  return apiOk({ questions: rows });
}

export async function POST(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const { user, supabase } = guard;

  // Bulk import support: { questions: [...] }
  if (body && typeof body === "object" && Array.isArray((body as { questions?: unknown[] }).questions)) {
    const rawList = (body as { questions: unknown[] }).questions;
    if (rawList.length === 0 || rawList.length > 200) {
      return apiError("VALIDATION_ERROR", "Bir martada 1 dan 200 gacha savol import qiling.", 400);
    }

    const toInsert = [];
    for (let i = 0; i < rawList.length; i += 1) {
      const p = AdminQuestionSchema.safeParse(rawList[i]);
      if (!p.success) {
        return apiError(
          "VALIDATION_ERROR",
          `${i + 1}-savolda xato: ${p.error.issues[0]?.message ?? "noto'g'ri format"}`,
          400
        );
      }
      const d = p.data;
      toInsert.push({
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
      });
    }

    const { data: inserted, error } = await supabase
      .from("question_bank")
      .insert(toInsert)
      .select("id");

    if (error) return apiError("BULK_IMPORT_FAILED", error.message, 400);

    await recordAdminAuditLog(supabase, {
      adminUserId: user.userId,
      action: "BULK_IMPORT_QUESTIONS",
      entityType: "question_bank",
      changes: { count: inserted?.length ?? 0 },
    });

    return apiOk({ importedCount: inserted?.length ?? 0 }, 201);
  }

  const parsed = AdminQuestionSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Savol ma'lumotlari noto'g'ri.",
      400
    );
  }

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

export async function PATCH(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const id = typeof body?.id === "string" ? body.id : "";
  if (!isValidUuid(id)) {
    return apiError("VALIDATION_ERROR", "Savol ID si noto'g'ri.", 400);
  }

  const { user, supabase } = guard;

  // Quick status toggle support
  if (
    body &&
    Object.keys(body).length === 2 &&
    typeof body.status === "string" &&
    ["draft", "published", "archived"].includes(body.status)
  ) {
    const { data: updated, error } = await supabase
      .from("question_bank")
      .update({ status: body.status })
      .eq("id", id)
      .select("*")
      .single();

    if (error) return apiError("ADMIN_QUESTION_UPDATE_FAILED", error.message, 400);

    await recordAdminAuditLog(supabase, {
      adminUserId: user.userId,
      action: "UPDATE_QUESTION_STATUS",
      entityType: "question_bank",
      entityId: id,
      changes: { status: body.status },
    });

    return apiOk({ question: updated });
  }

  const parsed = AdminQuestionSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Savol ma'lumotlari noto'g'ri.",
      400
    );
  }

  const d = parsed.data;
  const { data: updated, error } = await supabase
    .from("question_bank")
    .update({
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
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !updated) {
    return apiError("ADMIN_QUESTION_UPDATE_FAILED", error?.message ?? "Xatolik", 400);
  }

  await recordAdminAuditLog(supabase, {
    adminUserId: user.userId,
    action: "UPDATE_QUESTION",
    entityType: "question_bank",
    entityId: id,
    changes: { topic: d.topic, status: d.status },
  });

  return apiOk({ question: updated });
}

export async function DELETE(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") ?? "";
  if (!isValidUuid(id)) {
    return apiError("VALIDATION_ERROR", "Savol ID si noto'g'ri.", 400);
  }

  const { user, supabase } = guard;
  const { error } = await supabase.from("question_bank").delete().eq("id", id);

  if (error) {
    // Agar savol test_questions da ishlatilgan bo'lsa (FK RESTRICT), arxivlaymiz
    if (error.code === "23503") {
      await supabase
        .from("question_bank")
        .update({ status: "archived" })
        .eq("id", id);
      await recordAdminAuditLog(supabase, {
        adminUserId: user.userId,
        action: "ARCHIVE_QUESTION_FK",
        entityType: "question_bank",
        entityId: id,
        changes: { reason: "Used in existing tests" },
      });
      return apiOk({ archived: true, message: "Savol eski testlarda ishlatilgani uchun arxivlandi." });
    }
    return apiError("ADMIN_QUESTION_DELETE_FAILED", error.message, 400);
  }

  await recordAdminAuditLog(supabase, {
    adminUserId: user.userId,
    action: "DELETE_QUESTION",
    entityType: "question_bank",
    entityId: id,
  });

  return apiOk({ deleted: true });
}
