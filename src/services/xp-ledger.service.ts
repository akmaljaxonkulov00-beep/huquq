import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  calculateEarnedXp,
  calculateLevelFromXp,
  type XPSourceType,
} from "@/services/gamification.service";
import { calculateTopicMastery } from "@/services/learning.service";

export async function awardVerifiedXp(
  supabase: SupabaseClient,
  params: {
    userId: string;
    sourceType: XPSourceType;
    sourceId?: string;
    idempotencyKey: string;
    scorePercent?: number;
    questionCount?: number;
    repeatAttemptCountForSameTest?: number;
    reason: string;
  }
): Promise<{ xpAwarded: number }> {
  const xpAmount = calculateEarnedXp({
    sourceType: params.sourceType,
    scorePercent: params.scorePercent,
    questionCount: params.questionCount,
    repeatAttemptCountForSameTest: params.repeatAttemptCountForSameTest,
  });

  if (xpAmount <= 0) return { xpAwarded: 0 };

  // xp_transactions INSERT faqat service_role/admin uchun ruxsat etilgan (anti-spoofing RLS)
  const db = createSupabaseAdminClient() ?? supabase;

  const { error: insertErr } = await db.from("xp_transactions").insert({
    user_id: params.userId,
    source_type: params.sourceType,
    source_id: params.sourceId ?? null,
    idempotency_key: params.idempotencyKey,
    xp_amount: xpAmount,
    reason: params.reason,
    status: "confirmed",
  });

  if (insertErr) {
    // Idempotency key allaqachon yozilgan bo'lsa, qayta XP qo'shmaymiz
    return { xpAwarded: 0 };
  }

  const { data: profile } = await db
    .from("profiles")
    .select("xp_total, streak_days, last_activity_date, full_name")
    .eq("id", params.userId)
    .maybeSingle();

  const newTotal = Number(profile?.xp_total ?? 0) + xpAmount;
  const levelInfo = calculateLevelFromXp(newTotal);

  const todayStr = new Date().toISOString().slice(0, 10);
  const yesterdayStr = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  let nextStreak = Number(profile?.streak_days ?? 0);

  if (profile?.last_activity_date === todayStr) {
    nextStreak = Math.max(1, nextStreak);
  } else if (profile?.last_activity_date === yesterdayStr) {
    nextStreak = nextStreak + 1;
  } else {
    nextStreak = 1;
  }

  await db
    .from("profiles")
    .update({
      xp_total: newTotal,
      level: levelInfo.level,
      streak_days: nextStreak,
      last_activity_date: todayStr,
    })
    .eq("id", params.userId);

  const { data: settings } = await db
    .from("user_settings")
    .select("leaderboard_opt_in")
    .eq("user_id", params.userId)
    .maybeSingle();

  if (settings?.leaderboard_opt_in) {
    const now = new Date();
    const day = now.getUTCDay() || 7;
    const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - day + 1));
    const weekStart = monday.toISOString().slice(0, 10);

    const { data: existingEntry } = await db
      .from("leaderboard_entries")
      .select("id, weekly_xp")
      .eq("user_id", params.userId)
      .eq("week_start", weekStart)
      .maybeSingle();

    if (existingEntry) {
      await db
        .from("leaderboard_entries")
        .update({
          weekly_xp: Number(existingEntry.weekly_xp) + xpAmount,
          is_visible: true,
          display_name: profile?.full_name || "Abituriyent",
        })
        .eq("id", existingEntry.id);
    } else {
      await db.from("leaderboard_entries").insert({
        user_id: params.userId,
        week_start: weekStart,
        display_name: profile?.full_name || "Abituriyent",
        weekly_xp: xpAmount,
        is_visible: true,
      });
    }
  }

  // Avtomatik yutuqlarni tekshirish va berish
  await checkAndAwardAchievements(db, params.userId, params.scorePercent).catch(() => null);

  return { xpAwarded: xpAmount };
}

async function checkAndAwardAchievements(
  db: SupabaseClient,
  userId: string,
  latestScorePercent?: number
) {
  const [
    { data: achievements },
    { data: earned },
    { count: testCount },
    { count: examCount },
    { count: kazusCount },
    { count: revisionCount },
  ] = await Promise.all([
    db.from("achievements").select("*").eq("status", "active"),
    db.from("user_achievements").select("achievement_id").eq("user_id", userId),
    db
      .from("test_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("status", "submitted"),
    db
      .from("exam_sessions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .in("status", ["submitted", "auto_submitted"]),
    db
      .from("case_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("status", "evaluated"),
    db
      .from("revision_progress")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId),
  ]);

  const earnedSet = new Set((earned ?? []).map((e) => e.achievement_id));

  for (const ach of achievements ?? []) {
    if (earnedSet.has(ach.id)) continue;
    const criteria = (ach.criteria ?? {}) as Record<string, unknown>;
    const type = String(criteria.type ?? "");
    const targetCount = Number(criteria.count ?? 1);
    const minPercent = Number(criteria.min_percent ?? 90);

    let qualified = false;
    if (type === "test_completed" && (testCount ?? 0) >= targetCount) qualified = true;
    if (type === "exam_completed" && (examCount ?? 0) >= targetCount) qualified = true;
    if (type === "kazus_completed" && (kazusCount ?? 0) >= targetCount) qualified = true;
    if (type === "revision_count" && (revisionCount ?? 0) >= targetCount) qualified = true;
    if (type === "high_score" && (latestScorePercent ?? 0) >= minPercent) qualified = true;

    if (!qualified) continue;

    const { error: achErr } = await db.from("user_achievements").insert({
      user_id: userId,
      achievement_id: ach.id,
      status: "active",
    });

    if (achErr) continue;

    const reward = Number(ach.xp_reward ?? 0);
    if (reward > 0) {
      const { error: txErr } = await db.from("xp_transactions").insert({
        user_id: userId,
        source_type: "achievement",
        source_id: ach.id,
        idempotency_key: `achievement:${userId}:${ach.id}`,
        xp_amount: reward,
        reason: `Yutuq qo'lga kiritildi: ${ach.title}`,
        status: "confirmed",
      });
      if (!txErr) {
        const { data: prof } = await db
          .from("profiles")
          .select("xp_total")
          .eq("id", userId)
          .maybeSingle();
        const nextTotal = Number(prof?.xp_total ?? 0) + reward;
        const levelInfo = calculateLevelFromXp(nextTotal);
        await db
          .from("profiles")
          .update({ xp_total: nextTotal, level: levelInfo.level })
          .eq("id", userId);
      }
    }

    await db.from("notifications").insert({
      user_id: userId,
      title: `Yangi yutuq: ${ach.title}!`,
      body: `${ach.description}${reward > 0 ? ` (+${reward} XP)` : ""}`,
      category: "achievement",
      action_url: "/gamification",
    });
  }
}

export async function updateKnowledgeProgressForTopics(
  supabase: SupabaseClient,
  userId: string,
  topicBreakdown: Record<string, { total: number; correct: number }>
) {
  for (const [topic, stat] of Object.entries(topicBreakdown)) {
    const { data: existing } = await supabase
      .from("knowledge_progress")
      .select("*")
      .eq("user_id", userId)
      .eq("subject", "Huquqshunoslik")
      .eq("topic", topic)
      .maybeSingle();

    const attemptsCount = Number(existing?.attempts_count ?? 0) + stat.total;
    const correctCount = Number(existing?.correct_count ?? 0) + stat.correct;
    const mastery = calculateTopicMastery({ attemptsCount, correctCount });

    if (existing) {
      await supabase
        .from("knowledge_progress")
        .update({
          attempts_count: attemptsCount,
          correct_count: correctCount,
          mastery_score: mastery.masteryScore,
          confidence_level: mastery.confidenceLevel,
          band: mastery.band,
          last_practiced_at: new Date().toISOString(),
        })
        .eq("id", existing.id);
    } else {
      await supabase.from("knowledge_progress").insert({
        user_id: userId,
        subject: "Huquqshunoslik",
        topic,
        attempts_count: attemptsCount,
        correct_count: correctCount,
        mastery_score: mastery.masteryScore,
        confidence_level: mastery.confidenceLevel,
        band: mastery.band,
        last_practiced_at: new Date().toISOString(),
      });
    }
  }
}
