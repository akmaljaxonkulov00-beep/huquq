import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";
import { isValidUuid } from "@/lib/utils";
import {
  CreateRevisionCardSchema,
  UpdateRevisionCardSchema,
} from "@/lib/validation/schemas";

export async function GET(request: Request) {
  const guard = await requireStudentOrAdmin(request, "revision-list");
  if (!guard.ok) return guard.response;

  const { user, supabase } = guard;
  const nowIso = new Date().toISOString();

  const [{ data: cards }, { data: history }] = await Promise.all([
    supabase
      .from("revision_cards")
      .select("*")
      .eq("user_id", user.userId)
      .neq("status", "archived")
      .order("next_review_at", { ascending: true }),
    supabase
      .from("revision_progress")
      .select("*")
      .eq("user_id", user.userId)
      .order("reviewed_at", { ascending: false })
      .limit(30),
  ]);

  const allCards = cards ?? [];
  const dueCards = allCards.filter(
    (c) => c.status === "active" && new Date(c.next_review_at).getTime() <= Date.parse(nowIso)
  );

  const historyList = history ?? [];
  const knowCount = historyList.filter((h) => h.rating === "know").length;
  const retentionRate =
    historyList.length > 0 ? Math.round((knowCount / historyList.length) * 100) : 0;

  return apiOk({
    dueCards,
    allCards,
    history: historyList,
    retentionRate,
  });
}

export async function POST(request: Request) {
  const guard = await requireStudentOrAdmin(request, "revision-create");
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = CreateRevisionCardSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Kartochka ma'lumotlari noto'g'ri.",
      400
    );
  }

  const { user, supabase } = guard;
  const { data: card, error } = await supabase
    .from("revision_cards")
    .insert({
      user_id: user.userId,
      source_type: parsed.data.sourceType,
      topic: parsed.data.topic,
      front_text: parsed.data.frontText,
      back_text: parsed.data.backText,
      article_ref: parsed.data.articleRef ?? null,
      interval_days: 1,
    })
    .select("*")
    .single();

  if (error || !card) {
    return apiError("CARD_CREATE_FAILED", error?.message ?? "Xatolik", 400);
  }

  return apiOk({ card }, 201);
}

export async function PATCH(request: Request) {
  const guard = await requireStudentOrAdmin(request, "revision-update");
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = UpdateRevisionCardSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Kartochka ma'lumotlari noto'g'ri.",
      400
    );
  }

  const { user, supabase } = guard;
  const d = parsed.data;
  const { data: updated, error } = await supabase
    .from("revision_cards")
    .update({
      ...(d.topic !== undefined ? { topic: d.topic } : {}),
      ...(d.frontText !== undefined ? { front_text: d.frontText } : {}),
      ...(d.backText !== undefined ? { back_text: d.backText } : {}),
      ...(d.articleRef !== undefined ? { article_ref: d.articleRef } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
    })
    .eq("id", d.id)
    .eq("user_id", user.userId)
    .select("*")
    .maybeSingle();

  if (error || !updated) {
    return apiError("CARD_UPDATE_FAILED", error?.message ?? "Kartochka topilmadi.", 404);
  }

  return apiOk({ card: updated });
}

export async function DELETE(request: Request) {
  const guard = await requireStudentOrAdmin(request, "revision-delete");
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id || !isValidUuid(id)) {
    return apiError("VALIDATION_ERROR", "Kartochka ID si noto'g'ri.", 400);
  }

  const { user, supabase } = guard;
  const { error } = await supabase
    .from("revision_cards")
    .delete()
    .eq("id", id)
    .eq("user_id", user.userId);

  if (error) {
    return apiError("CARD_DELETE_FAILED", error.message, 400);
  }

  return apiOk({ deleted: true });
}
