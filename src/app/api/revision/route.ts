import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";
import { CreateRevisionCardSchema } from "@/lib/validation/schemas";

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
