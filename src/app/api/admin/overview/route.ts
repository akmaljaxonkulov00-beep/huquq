import { apiOk } from "@/lib/security/rate-limit";
import { requireAdminUser } from "@/lib/auth/guards";
import { isAiConfigured, isSupabaseConfigured } from "@/lib/env";

export async function GET(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const { supabase } = guard;
  const [
    usersCount,
    questionsCount,
    testAttemptsCount,
    examSessionsCount,
    legalDocsCount,
    casesCount,
    universitiesCount,
  ] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("question_bank").select("id", { count: "exact", head: true }),
    supabase.from("test_attempts").select("id", { count: "exact", head: true }),
    supabase.from("exam_sessions").select("id", { count: "exact", head: true }),
    supabase.from("legal_documents").select("id", { count: "exact", head: true }),
    supabase.from("case_scenarios").select("id", { count: "exact", head: true }),
    supabase.from("universities").select("id", { count: "exact", head: true }),
  ]);

  return apiOk({
    counts: {
      users: usersCount.count ?? 0,
      questions: questionsCount.count ?? 0,
      testAttempts: testAttemptsCount.count ?? 0,
      examSessions: examSessionsCount.count ?? 0,
      legalDocs: legalDocsCount.count ?? 0,
      cases: casesCount.count ?? 0,
      universities: universitiesCount.count ?? 0,
    },
    system: {
      supabaseConfigured: isSupabaseConfigured(),
      aiConfigured: isAiConfigured(),
    },
  });
}
