import { z } from "zod";
import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireAdminUser } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { getServerEnv } from "@/lib/env";
import { isValidUuid } from "@/lib/utils";
import { generateStructuredAIResponse } from "@/lib/ai/service";
import { recordAdminAuditLog } from "@/services/audit.service";

export async function GET(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const db = createSupabaseAdminClient() ?? guard.supabase;
  const [{ data: docs }, { data: aiSessions }] = await Promise.all([
    db
      .from("uploaded_documents")
      .select(
        "id, user_id, title, original_filename, file_extension, file_size_bytes, page_count, status, parse_error, storage_path, created_at, profiles:user_id(full_name, email)"
      )
      .order("created_at", { ascending: false })
      .limit(100),
    db
      .from("ai_sessions")
      .select(
        "id, user_id, title, mode, status, current_question_index, updated_at, profiles:user_id(full_name, email)"
      )
      .order("updated_at", { ascending: false })
      .limit(50),
  ]);

  return apiOk({
    documents: docs ?? [],
    aiSessions: aiSessions ?? [],
  });
}

export async function POST(request: Request) {
  // Live AI provider ping check from Admin Panel
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const started = Date.now();
  try {
    const PingSchema = z.object({ ok: z.boolean(), reply: z.string() });
    const res = await generateStructuredAIResponse(
      {
        messages: [
          {
            role: "system",
            content: 'Faqat JSON qaytaring: {"ok": true, "reply": "tayyor"}',
          },
          { role: "user", content: "Tizim tekshiruvi: qisqa JSON javob bering." },
        ],
        maxTokens: 600,
      },
      PingSchema
    );

    return apiOk({
      ok: true,
      provider: res.provider,
      model: res.model,
      usageTokens: res.usageTokens,
      latencyMs: Date.now() - started,
      reply: res.data.reply,
    });
  } catch (err) {
    return apiError(
      "AI_PING_FAILED",
      err instanceof Error ? err.message : "AI provayderi javob bermadi.",
      502
    );
  }
}

export async function DELETE(request: Request) {
  // Broken/archived document cleanup by admin
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const docId = searchParams.get("docId") ?? "";
  if (!isValidUuid(docId)) {
    return apiError("VALIDATION_ERROR", "Hujjat ID si noto'g'ri.", 400);
  }

  const { user } = guard;
  const db = createSupabaseAdminClient() ?? guard.supabase;
  const { data: doc } = await db
    .from("uploaded_documents")
    .select("id, storage_path, title")
    .eq("id", docId)
    .maybeSingle();

  if (!doc) return apiError("NOT_FOUND", "Hujjat topilmadi.", 404);

  if (doc.storage_path) {
    const env = getServerEnv();
    await db.storage.from(env.materialsBucket).remove([doc.storage_path]);
  }

  await db.from("uploaded_documents").delete().eq("id", docId);

  await recordAdminAuditLog(db, {
    adminUserId: user.userId,
    action: "DELETE_USER_DOCUMENT",
    entityType: "uploaded_documents",
    entityId: docId,
    changes: { title: doc.title },
  });

  return apiOk({ deleted: true });
}
