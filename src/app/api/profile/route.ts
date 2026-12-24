import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { ProfileUpdateSchema } from "@/lib/validation/schemas";

export async function GET(request: Request) {
  const guard = await requireStudentOrAdmin(request, "profile-read");
  if (!guard.ok) return guard.response;

  const { user, supabase } = guard;
  const [{ data: profile }, { data: settings }, { data: learningProfile }] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.userId).maybeSingle(),
      supabase
        .from("user_settings")
        .select("*")
        .eq("user_id", user.userId)
        .maybeSingle(),
      supabase
        .from("learning_profiles")
        .select("*")
        .eq("user_id", user.userId)
        .maybeSingle(),
    ]);

  return apiOk({
    user,
    profile,
    settings,
    learningProfile,
  });
}

export async function PATCH(request: Request) {
  const guard = await requireStudentOrAdmin(request, "profile-write");
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = ProfileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Profil ma'lumotlari noto'g'ri.",
      400
    );
  }

  const { user, supabase } = guard;
  const d = parsed.data;

  const { error: profileErr } = await supabase
    .from("profiles")
    .update({
      full_name: d.fullName,
      phone: d.phone ?? null,
      target_university: d.targetUniversity ?? null,
      target_exam_type: d.targetExamType,
      bio: d.bio,
    })
    .eq("id", user.userId);

  if (profileErr) {
    return apiError("PROFILE_UPDATE_FAILED", profileErr.message, 400);
  }

  const { error: settingsErr } = await supabase
    .from("user_settings")
    .update({
      daily_goal_minutes: d.dailyGoalMinutes,
      weekly_goal_tests: d.weeklyGoalTests,
      leaderboard_opt_in: d.leaderboardOptIn,
      email_notifications: d.emailNotifications,
      theme: d.theme,
    })
    .eq("user_id", user.userId);

  if (settingsErr) {
    return apiError("SETTINGS_UPDATE_FAILED", settingsErr.message, 400);
  }

  // Haftalik reyting ko'rinishini profil sozlamasi bilan darhol sinxronlash
  await supabase
    .from("leaderboard_entries")
    .update({ is_visible: d.leaderboardOptIn, display_name: d.fullName })
    .eq("user_id", user.userId);

  return apiOk({ updated: true });
}

export async function DELETE(request: Request) {
  const guard = await requireStudentOrAdmin(request, "profile-delete");
  if (!guard.ok) return guard.response;

  const { user, supabase } = guard;
  const adminClient = createSupabaseAdminClient();

  // Hisobni yumshoq o'chirish + agar service_role mavjud bo'lsa Auth dan o'chirish
  await supabase
    .from("profiles")
    .update({ status: "deleted" })
    .eq("id", user.userId);

  if (adminClient) {
    await adminClient.auth.admin.deleteUser(user.userId);
  } else {
    await supabase.auth.signOut();
  }

  return apiOk({
    deleted: true,
    message: "Hisobingiz o'chirish jarayoniga o'tkazildi va sessiya yopildi.",
  });
}
