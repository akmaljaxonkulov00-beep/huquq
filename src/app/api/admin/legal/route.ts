import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireAdminUser } from "@/lib/auth/guards";
import { AdminLegalDocSchema } from "@/lib/validation/schemas";
import { isValidUuid } from "@/lib/utils";
import {
  compareLegalDocumentVersions,
  extractArticlesFromLegalText,
} from "@/services/legal.service";
import { recordAdminAuditLog } from "@/services/audit.service";

export async function GET(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const { supabase } = guard;
  const { data, error } = await supabase
    .from("legal_documents")
    .select("*, legal_document_versions(*), legal_changes(*)")
    .order("updated_at", { ascending: false });

  if (error) return apiError("ADMIN_LEGAL_ERROR", error.message, 400);
  return apiOk({ documents: data ?? [] });
}

export async function POST(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = AdminLegalDocSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Hujjat ma'lumotlari noto'g'ri.",
      400
    );
  }

  const { user, supabase } = guard;
  const d = parsed.data;

  const { data: existingDoc } = await supabase
    .from("legal_documents")
    .select("*")
    .eq("title", d.title)
    .maybeSingle();

  let docId = existingDoc?.id as string | undefined;

  if (!docId) {
    const { data: createdDoc, error: docErr } = await supabase
      .from("legal_documents")
      .insert({
        title: d.title,
        doc_number: d.docNumber ?? null,
        category: d.category,
        source_name: d.sourceName,
        official_url: d.officialUrl ?? null,
        adopted_date: d.adoptedDate ?? null,
        effective_date: d.effectiveDate ?? null,
        last_checked_at: new Date().toISOString().slice(0, 10),
        monitoring_mode: "manual_admin_import",
        is_demo: d.isDemo,
        status: d.status,
      })
      .select("*")
      .single();

    if (docErr || !createdDoc) {
      return apiError("LEGAL_DOC_CREATE_FAILED", docErr?.message ?? "Xatolik", 400);
    }
    docId = createdDoc.id;
  } else {
    await supabase
      .from("legal_documents")
      .update({
        last_checked_at: new Date().toISOString().slice(0, 10),
        official_url: d.officialUrl ?? existingDoc.official_url,
        status: d.status,
      })
      .eq("id", docId);
  }

  const { data: prevVersions } = await supabase
    .from("legal_document_versions")
    .select("*")
    .eq("legal_document_id", docId)
    .order("created_at", { ascending: false })
    .limit(1);

  const prevVersion = prevVersions?.[0] ?? null;

  const { data: newVersion, error: verErr } = await supabase
    .from("legal_document_versions")
    .insert({
      legal_document_id: docId,
      version_label: d.versionLabel,
      effective_date: d.effectiveDate ?? null,
      full_text: d.fullText,
      summary: d.summary,
      status: d.status,
    })
    .select("*")
    .single();

  if (verErr || !newVersion) {
    return apiError("LEGAL_VERSION_CREATE_FAILED", verErr?.message ?? "Xatolik", 400);
  }

  const parsedArticles = extractArticlesFromLegalText(d.fullText);
  if (parsedArticles.length > 0) {
    await supabase.from("legal_articles").insert(
      parsedArticles.map((a) => ({
        legal_document_id: docId,
        version_id: newVersion.id,
        article_number: a.articleNumber,
        title: a.title,
        content: a.content,
        status: d.status,
      }))
    );
  }

  if (prevVersion) {
    const diffs = compareLegalDocumentVersions(
      prevVersion.full_text ?? "",
      d.fullText
    );
    if (diffs.length > 0) {
      await supabase.from("legal_changes").insert(
        diffs.map((chg) => ({
          legal_document_id: docId,
          old_version_id: prevVersion.id,
          new_version_id: newVersion.id,
          article_number: chg.articleNumber,
          old_text: chg.oldText,
          new_text: chg.newText,
          explanation: `Versiya ${prevVersion.version_label} -> ${d.versionLabel} o'zgarishi (${chg.changeKind}).`,
          source_url: d.officialUrl ?? null,
          effective_date: d.effectiveDate ?? null,
          status: d.status,
        }))
      );
    }
  }

  await recordAdminAuditLog(supabase, {
    adminUserId: user.userId,
    action: "IMPORT_LEGAL_DOCUMENT",
    entityType: "legal_documents",
    entityId: docId,
    changes: { title: d.title, versionLabel: d.versionLabel, articles: parsedArticles.length },
  });

  return apiOk({ documentId: docId, version: newVersion, extractedArticles: parsedArticles.length }, 201);
}

export async function PATCH(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as {
    id?: string;
    title?: string;
    docNumber?: string | null;
    category?: string;
    sourceName?: string;
    officialUrl?: string | null;
    status?: "draft" | "published" | "archived";
    isDemo?: boolean;
  } | null;

  if (!body?.id || !isValidUuid(body.id)) {
    return apiError("VALIDATION_ERROR", "Hujjat ID si noto'g'ri.", 400);
  }

  const { user, supabase } = guard;
  const updates: Record<string, unknown> = {
    last_checked_at: new Date().toISOString().slice(0, 10),
  };
  if (body.title) updates.title = body.title.trim();
  if (body.docNumber !== undefined) updates.doc_number = body.docNumber || null;
  if (body.category) updates.category = body.category.trim();
  if (body.sourceName) updates.source_name = body.sourceName.trim();
  if (body.officialUrl !== undefined) updates.official_url = body.officialUrl || null;
  if (body.status && ["draft", "published", "archived"].includes(body.status)) {
    updates.status = body.status;
  }
  if (typeof body.isDemo === "boolean") updates.is_demo = body.isDemo;

  const { data: updated, error } = await supabase
    .from("legal_documents")
    .update(updates)
    .eq("id", body.id)
    .select("*")
    .single();

  if (error) return apiError("LEGAL_DOC_UPDATE_FAILED", error.message, 400);

  await recordAdminAuditLog(supabase, {
    adminUserId: user.userId,
    action: "UPDATE_LEGAL_DOCUMENT",
    entityType: "legal_documents",
    entityId: body.id,
    changes: updates,
  });

  return apiOk({ document: updated });
}

export async function DELETE(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") ?? "";
  const versionId = searchParams.get("versionId");

  const { user, supabase } = guard;

  if (versionId) {
    if (!isValidUuid(versionId)) {
      return apiError("VALIDATION_ERROR", "Versiya ID si noto'g'ri.", 400);
    }
    const { error } = await supabase
      .from("legal_document_versions")
      .delete()
      .eq("id", versionId);
    if (error) return apiError("LEGAL_VERSION_DELETE_FAILED", error.message, 400);

    await recordAdminAuditLog(supabase, {
      adminUserId: user.userId,
      action: "DELETE_LEGAL_VERSION",
      entityType: "legal_document_versions",
      entityId: versionId,
    });
    return apiOk({ deleted: true });
  }

  if (!isValidUuid(id)) {
    return apiError("VALIDATION_ERROR", "Hujjat ID si noto'g'ri.", 400);
  }

  const { error } = await supabase.from("legal_documents").delete().eq("id", id);
  if (error) return apiError("LEGAL_DOC_DELETE_FAILED", error.message, 400);

  await recordAdminAuditLog(supabase, {
    adminUserId: user.userId,
    action: "DELETE_LEGAL_DOCUMENT",
    entityType: "legal_documents",
    entityId: id,
  });

  return apiOk({ deleted: true });
}
