import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";
import { computeLineDiff } from "@/services/legal.service";

export async function GET(request: Request) {
  const guard = await requireStudentOrAdmin(request, "legal-list");
  if (!guard.ok) return guard.response;

  const { supabase } = guard;
  const { searchParams } = new URL(request.url);
  const docId = searchParams.get("docId");

  const { data: documents, error } = await supabase
    .from("legal_documents")
    .select("*, legal_document_versions(*), legal_changes(*)")
    .eq("status", "published")
    .order("updated_at", { ascending: false });

  if (error) {
    return apiError("LEGAL_FETCH_FAILED", error.message, 400);
  }

  let versionDiff = null;
  if (docId) {
    const target = (documents ?? []).find((d) => d.id === docId);
    const versions = Array.isArray(target?.legal_document_versions)
      ? [...target.legal_document_versions].sort((a, b) =>
          String(a.created_at).localeCompare(String(b.created_at))
        )
      : [];

    if (versions.length >= 2) {
      const prev = versions[versions.length - 2];
      const latest = versions[versions.length - 1];
      versionDiff = {
        oldVersionLabel: prev.version_label,
        newVersionLabel: latest.version_label,
        lines: computeLineDiff(prev.full_text ?? "", latest.full_text ?? ""),
      };
    }
  }

  return apiOk({
    documents: documents ?? [],
    versionDiff,
  });
}
