import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireStudentOrAdmin } from "@/lib/auth/guards";
import { getServerEnv } from "@/lib/env";
import {
  analyzeDocumentStructure,
  chunkDocumentPages,
  extractDocumentPages,
  validateUploadFileMetadata,
} from "@/services/document.service";

export async function GET(request: Request) {
  const guard = await requireStudentOrAdmin(request, "docs-list");
  if (!guard.ok) return guard.response;

  const { user, supabase } = guard;
  const { data: docs, error } = await supabase
    .from("uploaded_documents")
    .select(
      "id, title, original_filename, file_extension, file_size_bytes, page_count, status, parse_error, created_at, document_analysis(detected_title, summary, topics, chapters, articles, key_terms, important_dates)"
    )
    .eq("user_id", user.userId)
    .neq("status", "archived")
    .order("created_at", { ascending: false });

  if (error) {
    return apiError("DOCUMENTS_FETCH_FAILED", error.message, 400);
  }

  return apiOk({ documents: docs ?? [] });
}

export async function POST(request: Request) {
  const guard = await requireStudentOrAdmin(request, "docs-upload");
  if (!guard.ok) return guard.response;

  const env = getServerEnv();
  const { user, supabase } = guard;

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return apiError("INVALID_MULTIPART", "Fayl yuklash so'rovi noto'g'ri formatda.", 400);
  }

  const file = formData.get("file");
  const customTitle = String(formData.get("title") ?? "").trim();

  if (!(file instanceof File)) {
    return apiError("FILE_REQUIRED", "PDF, DOCX yoki TXT faylni tanlang.", 400);
  }

  const validation = validateUploadFileMetadata(
    file.name,
    file.type,
    file.size,
    env.maxUploadSizeMb
  );
  if (!validation.ok) {
    return apiError("INVALID_FILE", validation.error, 400);
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const storagePath = `${user.userId}/${Date.now()}-${validation.file.safeName}`;
  const storageContentType =
    validation.file.extension === "pdf"
      ? "application/pdf"
      : validation.file.extension === "docx"
        ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        : "text/plain";

  const { error: uploadErr } = await supabase.storage
    .from(env.materialsBucket)
    .upload(storagePath, buffer, {
      contentType: storageContentType,
      upsert: false,
    });

  if (uploadErr) {
    return apiError(
      "STORAGE_UPLOAD_FAILED",
      `Faylni xavfsiz omborga saqlab bo'lmadi: ${uploadErr.message}`,
      500
    );
  }

  const docTitle =
    customTitle || validation.file.safeName.replace(/\.[^.]+$/, "");

  const { data: docRow, error: docInsertErr } = await supabase
    .from("uploaded_documents")
    .insert({
      user_id: user.userId,
      title: docTitle,
      original_filename: validation.file.safeName,
      mime_type: validation.file.mimeType,
      file_extension: validation.file.extension,
      file_size_bytes: validation.file.sizeBytes,
      storage_path: storagePath,
      status: "processing",
    })
    .select("*")
    .single();

  if (docInsertErr || !docRow) {
    return apiError("DOCUMENT_CREATE_FAILED", docInsertErr?.message ?? "Xatolik", 500);
  }

  try {
    const { pages, totalPages } = await extractDocumentPages(
      buffer,
      validation.file.extension,
      env.maxUploadPages
    );

    if (pages.length === 0) {
      await supabase
        .from("uploaded_documents")
        .update({
          status: "failed",
          parse_error: "Fayldan o'qiladigan matn topilmadi (bo'sh yoki faqat rasm/skan PDF).",
        })
        .eq("id", docRow.id);

      return apiError(
        "EMPTY_DOCUMENT_TEXT",
        "Yuklangan fayldan matn ajratib olinmadi. Matnli PDF, DOCX yoki TXT yuklang.",
        400
      );
    }

    const structure = analyzeDocumentStructure(docTitle, pages);
    const chunks = chunkDocumentPages(pages);

    const chunkRows = chunks.map((c) => ({
      document_id: docRow.id,
      user_id: user.userId,
      chunk_index: c.chunkIndex,
      content: c.content,
      page_number: c.pageNumber,
      chapter_title: c.chapterTitle,
      article_ref: c.articleRef,
      token_count: c.tokenCount,
      status: "active",
    }));

    const { error: chunkErr } = await supabase
      .from("document_chunks")
      .insert(chunkRows);

    if (chunkErr) {
      throw new Error(chunkErr.message);
    }

    await supabase.from("document_analysis").insert({
      document_id: docRow.id,
      user_id: user.userId,
      detected_title: structure.detectedTitle,
      summary: `${totalPages} sahifa va ${chunks.length} ta bo'lak tahlil qilindi.`,
      topics: structure.topics,
      chapters: structure.chapters,
      articles: structure.articles,
      key_terms: structure.keyTerms,
      important_dates: structure.importantDates,
      status: "active",
    });

    await supabase
      .from("uploaded_documents")
      .update({
        page_count: totalPages,
        status: "ready",
        parse_error: null,
      })
      .eq("id", docRow.id);

    return apiOk(
      {
        documentId: docRow.id,
        title: docTitle,
        totalPages,
        chunkCount: chunks.length,
        structure,
      },
      201
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Hujjatni tahlil qilishda xato.";
    await supabase
      .from("uploaded_documents")
      .update({ status: "failed", parse_error: message })
      .eq("id", docRow.id);
    return apiError("DOCUMENT_PARSE_FAILED", message, 400);
  }
}
