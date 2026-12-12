import { apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";
import {
  calculateLevelFromXp,
  getNeutralStreakMessage,
} from "@/services/gamification.service";

export async function GET(request: Request) {
  const guard = await requireStudentOrAdmin(request, "gamification");
  if (!guard.ok) return guard.response;

  const { user, supabase } = guard;
  const [
    { data: profile },
    { data: settings },
    { data: xpHistory },
    { data: allAchievements },
    { data: earnedAchievements },
    { data: leaderboard },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("xp_total, level, streak_days, last_activity_date")
      .eq("id", user.userId)
      .maybeSingle(),
    supabase
      .from("user_settings")
      .select("leaderboard_opt_in")
      .eq("user_id", user.userId)
      .maybeSingle(),
    supabase
      .from("xp_transactions")
      .select("*")
      .eq("user_id", user.userId)
      .order("created_at", { ascending: false })
      .limit(25),
    supabase.from("achievements").select("*").eq("status", "active"),
    supabase
      .from("user_achievements")
      .select("achievement_id, earned_at")
      .eq("user_id", user.userId),
    supabase
      .from("leaderboard_entries")
      .select("display_name, weekly_xp, week_start, user_id")
      .eq("is_visible", true)
      .order("weekly_xp", { ascending: false })
      .limit(20),
  ]);

  const xpTotal = Number(profile?.xp_total ?? 0);
  const levelInfo = calculateLevelFromXp(xpTotal);

  const todayStr = new Date().toISOString().slice(0, 10);
  const yesterdayStr = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const lastDate = profile?.last_activity_date;
  const wasReset =
    Boolean(lastDate) && lastDate !== todayStr && lastDate !== yesterdayStr;

  const streakDays = wasReset ? 0 : Number(profile?.streak_days ?? 0);

  return apiOk({
    xpTotal,
    levelInfo,
    streakDays,
    streakMessage: getNeutralStreakMessage(streakDays, wasReset),
    leaderboardOptIn: Boolean(settings?.leaderboard_opt_in),
    xpHistory: xpHistory ?? [],
    achievements: allAchievements ?? [],
    earnedAchievements: earnedAchievements ?? [],
    leaderboard: leaderboard ?? [],
  });
}
