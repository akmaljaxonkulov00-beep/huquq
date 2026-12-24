import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";
import { getServerEnv, isAiConfigured, isAiProviderRestrictedForMinors } from "@/lib/env";
import { SubmitKazusSchema } from "@/lib/validation/schemas";
import { evaluateKazusSolution, type KazusRubricItem } from "@/services/kazus.service";
import { AINotConfiguredError, AIProviderComplianceError } from "@/lib/ai/adapter";
import {
  awardVerifiedXp,
  updateKnowledgeProgressForTopics,
} from "@/services/xp-ledger.service";

export async function POST(request: Request) {
  const guard = await requireStudentOrAdmin(request, "kazus-submit");
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = SubmitKazusSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Kazus yechimi noto'g'ri.",
      400
    );
  }

  const env = getServerEnv();
  if (!isAiConfigured()) {
    if (isAiProviderRestrictedForMinors(env.aiProvider)) {
      return apiError(
        "AI_PROVIDER_COMPLIANCE_BLOCKED",
        `Tanlangan "${env.aiProvider}" provayderi AI_MINOR_COMPLIANCE_MODE=strict rejimida cheklangan. Iltimos, openai yoki anthropic provayderini sozlang yoki AI_MINOR_COMPLIANCE_MODE=standard qiling.`,
        403
      );
    }
    return apiError(
      "AI_NOT_CONFIGURED",
      "Kazus Lab AI baholash funksiyasi uchun serverda AI_PROVIDER (groq, gemini, openai yoki anthropic) va tegishli API kalitini sozlang.",
      503
    );
  }

  const { user, supabase } = guard;
  const { data: scenario } = await supabase
    .from("case_scenarios")
    .select("*")
    .eq("id", parsed.data.caseId)
    .eq("status", "published")
    .maybeSingle();

  if (!scenario) {
    return apiError("NOT_FOUND", "Tanlangan kazus topilmadi.", 404);
  }

  const verifiedArticleIds = Array.isArray(scenario.verified_articles)
    ? (scenario.verified_articles as string[])
    : [];

  let verifiedArticles: Array<{ articleNumber: string; content: string }> = [];
  if (verifiedArticleIds.length > 0) {
    const { data: articles } = await supabase
      .from("legal_articles")
      .select("article_number, content")
      .in("article_number", verifiedArticleIds)
      .eq("status", "published");

    verifiedArticles = (articles ?? []).map((a) => ({
      articleNumber: a.article_number,
      content: a.content,
    }));
  }

  const rubric = Array.isArray(scenario.rubric)
    ? (scenario.rubric as KazusRubricItem[])
    : [];

  try {
    const evalRes = await evaluateKazusSolution({
      caseTitle: scenario.title,
      facts: scenario.facts,
      questionPrompt: scenario.question_prompt,
      studentSolution: parsed.data.solution,
      rubric,
      verifiedArticles,
    });

    const maxScore = rubric.reduce((sum, r) => sum + r.max_points, 0) || 100;

    const { data: attempt, error: insertErr } = await supabase
      .from("case_attempts")
      .insert({
        case_id: scenario.id,
        user_id: user.userId,
        student_solution: parsed.data.solution,
        ai_evaluation: evalRes.evaluation,
        total_score: evalRes.evaluation.totalScore,
        max_score: maxScore,
        cited_articles: evalRes.evaluation.citedArticles,
        uncertainty_disclosed: evalRes.evaluation.uncertaintyDisclosed,
        status: "evaluated",
      })
      .select("*")
      .single();

    if (insertErr || !attempt) {
      return apiError("KAZUS_SAVE_FAILED", insertErr?.message ?? "Xatolik", 500);
    }

    const scoreRatio = maxScore > 0 ? (evalRes.evaluation.totalScore / maxScore) * 100 : 0;
    await updateKnowledgeProgressForTopics(supabase, user.userId, {
      [scenario.topic]: {
        total: 1,
        correct: scoreRatio >= 60 ? 1 : 0,
      },
    });

    const { xpAwarded } = await awardVerifiedXp(supabase, {
      userId: user.userId,
      sourceType: "kazus",
      sourceId: attempt.id,
      idempotencyKey: `kazus:${attempt.id}`,
      scorePercent: scoreRatio,
      reason: `Kazus Lab yechimi (${scenario.title})`,
    });

    return apiOk({ attempt, evaluation: evalRes.evaluation, xpAwarded }, 201);
  } catch (err) {
    if (err instanceof AIProviderComplianceError) {
      return apiError("AI_PROVIDER_COMPLIANCE_BLOCKED", err.message, 403);
    }
    if (err instanceof AINotConfiguredError) {
      return apiError("AI_NOT_CONFIGURED", err.message, 503);
    }
    const msg = err instanceof Error ? err.message : "Kazus baholashda xato.";
    return apiError("KAZUS_EVALUATION_ERROR", msg, 502);
  }
}
