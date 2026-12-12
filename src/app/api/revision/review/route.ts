import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";
import { RateRevisionCardSchema } from "@/lib/validation/schemas";
import { calculateNextRevisionSchedule } from "@/services/learning.service";
import { awardVerifiedXp } from "@/services/xp-ledger.service";

export async function POST(request: Request) {
  const guard = await requireStudentOrAdmin(request, "revision-review");
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = RateRevisionCardSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "Baholash ma'lumoti noto'g'ri.", 400);
  }

  const { user, supabase } = guard;
  const { data: card } = await supabase
    .from("revision_cards")
    .select("*")
    .eq("id", parsed.data.cardId)
    .eq("user_id", user.userId)
    .maybeSingle();

  if (!card) {
    return apiError("NOT_FOUND", "Takrorlash kartochkasi topilmadi.", 404);
  }

  const schedule = calculateNextRevisionSchedule({
    currentIntervalDays: Number(card.interval_days ?? 1),
    easeFactor: Number(card.ease_factor ?? 2.5),
    repetitionCount: Number(card.repetition_count ?? 0),
    rating: parsed.data.rating,
  });

  const nowIso = new Date().toISOString();

  await supabase
    .from("revision_cards")
    .update({
      interval_days: schedule.nextIntervalDays,
      ease_factor: schedule.nextEaseFactor,
      repetition_count: schedule.nextRepetitionCount,
      next_review_at: schedule.nextReviewAt.toISOString(),
      last_reviewed_at: nowIso,
      status: schedule.status,
    })
    .eq("id", card.id);

  const { data: progressRow } = await supabase
    .from("revision_progress")
    .insert({
      card_id: card.id,
      user_id: user.userId,
      rating: parsed.data.rating,
      previous_interval_days: Number(card.interval_days ?? 1),
      next_interval_days: schedule.nextIntervalDays,
      reviewed_at: nowIso,
    })
    .select("*")
    .single();

  const { xpAwarded } = await awardVerifiedXp(supabase, {
    userId: user.userId,
    sourceType: "revision",
    sourceId: card.id,
    idempotencyKey: `revision:${card.id}:${nowIso.slice(0, 16)}`,
    reason: `Smart Revision takrorlash (${card.topic})`,
  });

  return apiOk({
    schedule,
    progress: progressRow,
    xpAwarded,
  });
}
