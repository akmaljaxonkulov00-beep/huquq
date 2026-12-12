import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";
import { getServerEnv } from "@/lib/env";
import { isValidUuid } from "@/lib/utils";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireStudentOrAdmin(request, "docs-detail");
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("INVALID_ID", "Hujjat identifikatori noto'g'ri.", 400);
  }

  const { user, supabase } = guard;
  const { data: doc } = await supabase
    .from("uploaded_documents")
    .select("*, document_analysis(*)")
    .eq("id", id)
    .maybeSingle();

  if (!doc || (doc.user_id !== user.userId && user.role !== "admin")) {
    return apiError("NOT_FOUND", "Hujjat topilmadi yoki ruxsat yo'q.", 404);
  }

  return apiOk({ document: doc });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireStudentOrAdmin(request, "docs-delete");
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("INVALID_ID", "Hujjat identifikatori noto'g'ri.", 400);
  }

  const { user, supabase } = guard;
  const { data: doc } = await supabase
    .from("uploaded_documents")
    .select("id, user_id, storage_path")
    .eq("id", id)
    .maybeSingle();

  if (!doc || (doc.user_id !== user.userId && user.role !== "admin")) {
    return apiError("NOT_FOUND", "Hujjat topilmadi yoki o'chirishga ruxsat yo'q.", 404);
  }

  const env = getServerEnv();
  if (doc.storage_path) {
    await supabase.storage.from(env.materialsBucket).remove([doc.storage_path]);
  }

  await supabase.from("uploaded_documents").delete().eq("id", id);
  return apiOk({ deleted: true });
}
