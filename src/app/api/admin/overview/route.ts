import { apiOk } from "@/lib/security/rate-limit";
import { requireAdminUser } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  getServerEnv,
  isAiConfigured,
  isAiProviderRestrictedForMinors,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/env";

export async function GET(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const db = createSupabaseAdminClient() ?? guard.supabase;
  const env = getServerEnv();

  const [
    usersCount,
    suspendedUsersCount,
    adminRolesCount,
    questionsCount,
    publishedQuestionsCount,
    examConfigsCount,
    testAttemptsCount,
    examSessionsCount,
    legalDocsCount,
    casesCount,
    caseAttemptsCount,
    universitiesCount,
    uploadedDocsCount,
    aiSessionsCount,
    xpRows,
    tokenRows,
    recentLogs,
  ] = await Promise.all([
    db.from("profiles").select("id", { count: "exact", head: true }),
    db
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("status", "suspended"),
    db
      .from("user_roles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin")
      .eq("status", "active"),
    db.from("question_bank").select("id", { count: "exact", head: true }),
    db
      .from("question_bank")
      .select("id", { count: "exact", head: true })
      .eq("status", "published"),
    db.from("exam_configs").select("id", { count: "exact", head: true }),
    db.from("test_attempts").select("id", { count: "exact", head: true }),
    db.from("exam_sessions").select("id", { count: "exact", head: true }),
    db.from("legal_documents").select("id", { count: "exact", head: true }),
    db.from("case_scenarios").select("id", { count: "exact", head: true }),
    db.from("case_attempts").select("id", { count: "exact", head: true }),
    db.from("universities").select("id", { count: "exact", head: true }),
    db.from("uploaded_documents").select("id", { count: "exact", head: true }),
    db.from("ai_sessions").select("id", { count: "exact", head: true }),
    db.from("xp_transactions").select("xp_amount").eq("status", "confirmed").limit(500),
    db.from("ai_messages").select("token_usage").limit(500),
    db
      .from("admin_audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const totalXpAwarded = (xpRows.data ?? []).reduce(
    (sum, r) => sum + Number(r.xp_amount ?? 0),
    0
  );
  const totalAiTokens = (tokenRows.data ?? []).reduce(
    (sum, r) => sum + Number(r.token_usage ?? 0),
    0
  );

  return apiOk({
    counts: {
      users: usersCount.count ?? 0,
      suspendedUsers: suspendedUsersCount.count ?? 0,
      admins: adminRolesCount.count ?? 0,
      questions: questionsCount.count ?? 0,
      publishedQuestions: publishedQuestionsCount.count ?? 0,
      examConfigs: examConfigsCount.count ?? 0,
      testAttempts: testAttemptsCount.count ?? 0,
      examSessions: examSessionsCount.count ?? 0,
      legalDocs: legalDocsCount.count ?? 0,
      cases: casesCount.count ?? 0,
      caseAttempts: caseAttemptsCount.count ?? 0,
      universities: universitiesCount.count ?? 0,
      uploadedDocs: uploadedDocsCount.count ?? 0,
      aiSessions: aiSessionsCount.count ?? 0,
      totalXpAwarded,
      totalAiTokens,
    },
    recentLogs: recentLogs.data ?? [],
    system: {
      supabaseConfigured: isSupabaseConfigured(),
      supabaseAdminConfigured: isSupabaseAdminConfigured(),
      aiConfigured: isAiConfigured(),
      aiProvider: env.aiProvider,
      aiFallbackProvider: env.aiFallbackProvider,
      aiChatModel: env.aiChatModel || null,
      aiFallbackModel: env.aiFallbackModel || null,
      aiMinorComplianceMode: env.aiMinorComplianceMode,
      aiMinorComplianceBlocked: isAiProviderRestrictedForMinors(env.aiProvider),
      googleOAuthEnabled: env.googleOAuthEnabled,
    },
  });
}
