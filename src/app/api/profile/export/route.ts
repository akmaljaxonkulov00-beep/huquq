import { NextResponse } from "next/server";
import { requireStudentOrAdmin } from "@/lib/auth/guards";

export async function GET(request: Request) {
  const guard = await requireStudentOrAdmin(request, "profile-export");
  if (!guard.ok) return guard.response;

  const { user, supabase } = guard;
  const [
    profile,
    settings,
    testAttempts,
    examSessions,
    caseAttempts,
    revisionCards,
    knowledgeProgress,
    xpTransactions,
    documents,
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.userId).maybeSingle(),
    supabase.from("user_settings").select("*").eq("user_id", user.userId).maybeSingle(),
    supabase.from("test_attempts").select("*").eq("user_id", user.userId),
    supabase.from("exam_sessions").select("*").eq("user_id", user.userId),
    supabase.from("case_attempts").select("*").eq("user_id", user.userId),
    supabase.from("revision_cards").select("*").eq("user_id", user.userId),
    supabase.from("knowledge_progress").select("*").eq("user_id", user.userId),
    supabase.from("xp_transactions").select("*").eq("user_id", user.userId),
    supabase.from("uploaded_documents").select("id,title,original_filename,created_at,status").eq("user_id", user.userId),
  ]);

  const exportPayload = {
    exportedAt: new Date().toISOString(),
    platform: "HuquqLab",
    userId: user.userId,
    profile: profile.data,
    settings: settings.data,
    testAttempts: testAttempts.data ?? [],
    examSessions: examSessions.data ?? [],
    caseAttempts: caseAttempts.data ?? [],
    revisionCards: revisionCards.data ?? [],
    knowledgeProgress: knowledgeProgress.data ?? [],
    xpTransactions: xpTransactions.data ?? [],
    uploadedDocuments: documents.data ?? [],
  };

  return new NextResponse(JSON.stringify(exportPayload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="huquqlab-data-export.json"`,
    },
  });
}
