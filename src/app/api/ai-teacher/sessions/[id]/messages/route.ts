import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";
import { getServerEnv, isAiConfigured, isAiProviderRestrictedForMinors } from "@/lib/env";
import { isValidUuid } from "@/lib/utils";
import { AskAITeacherSchema } from "@/lib/validation/schemas";
import {
  answerFromUploadedMaterial,
  evaluateStudentMaterialAnswer,
} from "@/services/ai-teacher.service";
import { AINotConfiguredError, AIProviderComplianceError } from "@/lib/ai/adapter";
import { awardVerifiedXp } from "@/services/xp-ledger.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireStudentOrAdmin(request, "ai-teacher-msg");
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("INVALID_ID", "Sessiya identifikatori noto'g'ri.", 400);
  }

  const body = await request.json().catch(() => null);
  const parsed = AskAITeacherSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Xabar matni noto'g'ri.",
      400
    );
  }

  const { user, supabase } = guard;
  const { data: session } = await supabase
    .from("ai_sessions")
    .select("*, uploaded_documents(id, title)")
    .eq("id", id)
    .maybeSingle();

  if (!session || (session.user_id !== user.userId && user.role !== "admin")) {
    return apiError("NOT_FOUND", "Sessiya topilmadi.", 404);
  }

  // Kunlik token kvotasini tekshirish
  const env = getServerEnv();
  const sinceIso = new Date(Date.now() - 86_400_000).toISOString();
  const { data: usageRows } = await supabase
    .from("ai_messages")
    .select("token_usage")
    .eq("user_id", user.userId)
    .gte("created_at", sinceIso);

  const usedToday = (usageRows ?? []).reduce(
    (sum, r) => sum + Number(r.token_usage ?? 0),
    0
  );
  if (usedToday >= env.aiDailyUserTokenQuota) {
    return apiError(
      "AI_QUOTA_EXCEEDED",
      "Kunlik AI foydalanish kvotasi tugadi. Ertaga davom ettiring.",
      429
    );
  }

  // O'quvchi joriy savolga javob bermaguncha keyingi savolga o'tmaslik qoidasi
  if (session.awaiting_answer && parsed.data.action === "next_question") {
    return apiError(
      "AWAITING_ANSWER",
      "Avval joriy savolga javob bering, so'ng keyingi savolga o'tishingiz mumkin.",
      409
    );
  }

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
      "AI Teacher ishlashi uchun serverda AI_PROVIDER (groq, gemini, openai yoki anthropic) va tegishli API kaliti sozlanmagan.",
      503
    );
  }

  const { data: rawChunks } = await supabase
    .from("document_chunks")
    .select("id, chunk_index, content, page_number, chapter_title, article_ref")
    .eq("document_id", session.document_id)
    .order("chunk_index", { ascending: true });

  const chunks = (rawChunks ?? []).map((c) => ({
    id: c.id,
    chunkIndex: c.chunk_index,
    content: c.content,
    pageNumber: c.page_number,
    chapterTitle: c.chapter_title,
    articleRef: c.article_ref,
  }));

  const { data: savedUserMsg } = await supabase
    .from("ai_messages")
    .insert({
      session_id: session.id,
      user_id: user.userId,
      role: "user",
      content: parsed.data.message,
    })
    .select("id")
    .single();

  try {
    if (parsed.data.action === "summarize") {
      const weakTopics = Array.isArray(session.weak_topics)
        ? (session.weak_topics as string[])
        : [];
      const docTitle =
        (session.uploaded_documents as { title?: string } | null)?.title ??
        "Yuklangan material";

      const summaryPrompt = `Sessiya xulosasini tuz. Hujjat: "${docTitle}". Zaif mavzular: ${
        weakTopics.length > 0 ? weakTopics.join(", ") : "aniqlanmagan"
      }. Foydalanuvchi so'rovi: ${parsed.data.message}`;

      const qaRes = await answerFromUploadedMaterial({
        question: summaryPrompt,
        mode: session.mode,
        chunks,
        documentTitle: docTitle,
      });

      const { data: savedMsg } = await supabase
        .from("ai_messages")
        .insert({
          session_id: session.id,
          user_id: user.userId,
          role: "assistant",
          content: qaRes.result.answer,
          citations: qaRes.result.citations,
          used_external_knowledge: qaRes.result.usedExternalKnowledge,
          not_found_in_material: qaRes.result.notFoundInMaterial,
          token_usage: qaRes.usageTokens,
        })
        .select("*")
        .single();

      return apiOk({ message: savedMsg, qa: qaRes.result });
    }

    if (parsed.data.action === "answer") {
      const { data: lastAssistant } = await supabase
        .from("ai_messages")
        .select("content")
        .eq("session_id", session.id)
        .eq("role", "assistant")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const evalRes = await evaluateStudentMaterialAnswer({
        questionAsked: lastAssistant?.content ?? "Material bo'yicha savol",
        studentAnswer: parsed.data.message,
        chunks,
        difficulty: parsed.data.difficulty,
      });

      const verdictLabel =
        evalRes.result.verdict === "correct"
          ? "To'g'ri"
          : evalRes.result.verdict === "partial"
            ? "Qisman to'g'ri"
            : "Noto'g'ri";

      const assistantText = `Baholash: ${verdictLabel} (${evalRes.result.scorePercent}%)\n\nIzoh: ${evalRes.result.explanation}\n\nTo'g'ri javob: ${evalRes.result.correctAnswerSummary}${
        evalRes.result.nextQuestion
          ? `\n\nKeyingi savol: ${evalRes.result.nextQuestion}`
          : ""
      }`;

      const { data: savedMsg } = await supabase
        .from("ai_messages")
        .insert({
          session_id: session.id,
          user_id: user.userId,
          role: "assistant",
          content: assistantText,
          evaluation_verdict: evalRes.result.verdict,
          explanation: evalRes.result.explanation,
          citations: evalRes.result.citations,
          token_usage: evalRes.usageTokens,
        })
        .select("*")
        .single();

      const weakTopics = Array.isArray(session.weak_topics)
        ? [...session.weak_topics]
        : [];
      if (evalRes.result.verdict !== "correct" && evalRes.result.weakTopic) {
        if (!weakTopics.includes(evalRes.result.weakTopic)) {
          weakTopics.push(evalRes.result.weakTopic);
        }
      }

      await supabase
        .from("ai_sessions")
        .update({
          awaiting_answer: Boolean(evalRes.result.nextQuestion),
          weak_topics: weakTopics,
          current_question_index: Number(session.current_question_index ?? 0) + 1,
        })
        .eq("id", session.id);

      await awardVerifiedXp(supabase, {
        userId: user.userId,
        sourceType: "ai_teacher",
        sourceId: session.id,
        idempotencyKey: `ai_eval:${session.id}:${savedMsg?.id ?? Date.now()}`,
        reason: "AI Teacher material savoliga javob tahlili",
      });

      return apiOk({ message: savedMsg, evaluation: evalRes.result });
    }

    // Default: grounded Q&A / lesson / next_question
    const docTitle =
      (session.uploaded_documents as { title?: string } | null)?.title ??
      "Yuklangan material";

    const qaRes = await answerFromUploadedMaterial({
      question: parsed.data.message,
      mode: session.mode,
      chunks,
      documentTitle: docTitle,
    });

    const content = qaRes.result.followUpQuestion
      ? `${qaRes.result.answer}\n\nTekshirish savoli: ${qaRes.result.followUpQuestion}`
      : qaRes.result.answer;

    const { data: savedMsg } = await supabase
      .from("ai_messages")
      .insert({
        session_id: session.id,
        user_id: user.userId,
        role: "assistant",
        content,
        citations: qaRes.result.citations,
        used_external_knowledge: qaRes.result.usedExternalKnowledge,
        not_found_in_material: qaRes.result.notFoundInMaterial,
        token_usage: qaRes.usageTokens,
      })
      .select("*")
      .single();

    if (qaRes.result.followUpQuestion) {
      await supabase
        .from("ai_sessions")
        .update({ awaiting_answer: true })
        .eq("id", session.id);
    }

    return apiOk({ message: savedMsg, qa: qaRes.result });
  } catch (err) {
    // AI xato bersa, yetim user xabarini o'chiramiz
    if (savedUserMsg?.id) {
      await supabase.from("ai_messages").delete().eq("id", savedUserMsg.id);
    }
    if (err instanceof AIProviderComplianceError) {
      return apiError("AI_PROVIDER_COMPLIANCE_BLOCKED", err.message, 403);
    }
    if (err instanceof AINotConfiguredError) {
      return apiError("AI_NOT_CONFIGURED", err.message, 503);
    }
    const msg = err instanceof Error ? err.message : "AI javob olishda xato.";
    return apiError("AI_TEACHER_ERROR", msg, 502);
  }
}
