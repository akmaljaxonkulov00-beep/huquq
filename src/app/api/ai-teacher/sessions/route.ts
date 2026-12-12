import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";
import { CreateAISessionSchema } from "@/lib/validation/schemas";

export async function GET(request: Request) {
  const guard = await requireStudentOrAdmin(request, "ai-sessions-list");
  if (!guard.ok) return guard.response;

  const { user, supabase } = guard;
  const { data: sessions, error } = await supabase
    .from("ai_sessions")
    .select("*, uploaded_documents(title, original_filename, page_count, status)")
    .eq("user_id", user.userId)
    .neq("status", "archived")
    .order("updated_at", { ascending: false });

  if (error) {
    return apiError("AI_SESSIONS_FETCH_FAILED", error.message, 400);
  }

  return apiOk({ sessions: sessions ?? [] });
}

export async function POST(request: Request) {
  const guard = await requireStudentOrAdmin(request, "ai-sessions-create");
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = CreateAISessionSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Sessiya ma'lumotlari noto'g'ri.",
      400
    );
  }

  const { user, supabase } = guard;
  const { data: doc } = await supabase
    .from("uploaded_documents")
    .select("id, user_id, title, status")
    .eq("id", parsed.data.documentId)
    .maybeSingle();

  if (!doc || (doc.user_id !== user.userId && user.role !== "admin")) {
    return apiError("NOT_FOUND", "Tanlangan material topilmadi.", 404);
  }

  if (doc.status !== "ready") {
    return apiError(
      "DOCUMENT_NOT_READY",
      "Material tahlili yakunlanmagan yoki xatolik bilan tugagan.",
      400
    );
  }

  const sessionTitle = parsed.data.title || `${doc.title} — ${parsed.data.mode.toUpperCase()}`;

  const { data: session, error } = await supabase
    .from("ai_sessions")
    .insert({
      user_id: user.userId,
      document_id: doc.id,
      mode: parsed.data.mode,
      title: sessionTitle,
      status: "active",
    })
    .select("*")
    .single();

  if (error || !session) {
    return apiError("SESSION_CREATE_FAILED", error?.message ?? "Xatolik", 500);
  }

  await supabase.from("ai_messages").insert({
    session_id: session.id,
    user_id: user.userId,
    role: "assistant",
    content: `"${doc.title}" materiali yuklandi va tahlil qilindi. Savolingizni yozishingiz yoki material bo'yicha birinchi savolni so'rashingiz mumkin.`,
    citations: [],
  });

  return apiOk({ session }, 201);
}
