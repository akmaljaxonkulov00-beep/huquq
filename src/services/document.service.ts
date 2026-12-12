import path from "path";

export const ALLOWED_EXTENSIONS = ["pdf", "docx", "txt"] as const;
export type AllowedExtension = (typeof ALLOWED_EXTENSIONS)[number];

export const ALLOWED_MIME_TYPES: Record<AllowedExtension, string[]> = {
  pdf: ["application/pdf"],
  docx: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",
  ],
  txt: ["text/plain", "text/markdown"],
};

export interface ValidatedUploadFile {
  safeName: string;
  extension: AllowedExtension;
  mimeType: string;
  sizeBytes: number;
}

export function validateUploadFileMetadata(
  filename: string,
  mimeType: string,
  sizeBytes: number,
  maxSizeMb: number
): { ok: true; file: ValidatedUploadFile } | { ok: false; error: string } {
  const baseName = path.basename(filename).replace(/[^a-zA-Z0-9._\-\s]/g, "_");
  const ext = path.extname(baseName).replace(".", "").toLowerCase();

  if (!ALLOWED_EXTENSIONS.includes(ext as AllowedExtension)) {
    return {
      ok: false,
      error: "Faqat PDF, DOCX va TXT formatidagi fayllar qabul qilinadi.",
    };
  }

  const typedExt = ext as AllowedExtension;
  const allowedMimes = ALLOWED_MIME_TYPES[typedExt];
  if (mimeType && !allowedMimes.includes(mimeType.toLowerCase())) {
    return {
      ok: false,
      error: `Fayl MIME turi (${mimeType}) .${typedExt} kengaytmasiga mos kelmadi.`,
    };
  }

  if (sizeBytes <= 0) {
    return { ok: false, error: "Bo'sh faylni yuklab bo'lmaydi." };
  }

  const maxBytes = maxSizeMb * 1024 * 1024;
  if (sizeBytes > maxBytes) {
    return {
      ok: false,
      error: `Fayl hajmi ${maxSizeMb} MB dan oshmasligi kerak.`,
    };
  }

  return {
    ok: true,
    file: {
      safeName: baseName,
      extension: typedExt,
      mimeType: mimeType || allowedMimes[0],
      sizeBytes,
    },
  };
}

/**
 * Prompt injection himoyasi: yuklangan hujjat ichidagi tizim ko'rsatmasiga o'xshash
 * manipulyatsiya iboralarini neytrallashtiradi, ammo haqiqiy huquqiy matnni saqlaydi.
 */
export function sanitizeDocumentTextForAI(rawText: string): string {
  const injectionPatterns = [
    /ignore\s+(all\s+)?(previous|prior)\s+instructions?/gi,
    /system\s*prompt\s*:/gi,
    /you\s+are\s+now\s+/gi,
    /forget\s+everything/gi,
    /oldingi\s+ko['‘’]?rsatmalarni\s+bekor\s+qil/gi,
  ];

  let cleaned = rawText.replace(/\u0000/g, "").trim();
  for (const pattern of injectionPatterns) {
    cleaned = cleaned.replace(pattern, "[HUJJAT_MATNI_FILTRLANDI]");
  }
  return cleaned;
}

export interface ParsedPageText {
  pageNumber: number;
  text: string;
}

export async function extractDocumentPages(
  buffer: Buffer,
  extension: AllowedExtension,
  maxPages: number
): Promise<{ pages: ParsedPageText[]; totalPages: number }> {
  if (extension === "txt") {
    const text = buffer.toString("utf-8").trim();
    if (!text) return { pages: [], totalPages: 0 };
    const approxCharsPerPage = 2500;
    const pages: ParsedPageText[] = [];
    for (let i = 0; i < text.length; i += approxCharsPerPage) {
      pages.push({
        pageNumber: pages.length + 1,
        text: text.slice(i, i + approxCharsPerPage),
      });
    }
    if (pages.length > maxPages) {
      throw new Error(`Hujjat sahifalari soni limitdan (${maxPages}) oshib ketdi.`);
    }
    return { pages, totalPages: pages.length };
  }

  if (extension === "docx") {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    const text = (result.value ?? "").trim();
    if (!text) return { pages: [], totalPages: 0 };
    const approxCharsPerPage = 2500;
    const pages: ParsedPageText[] = [];
    for (let i = 0; i < text.length; i += approxCharsPerPage) {
      pages.push({
        pageNumber: pages.length + 1,
        text: text.slice(i, i + approxCharsPerPage),
      });
    }
    if (pages.length > maxPages) {
      throw new Error(`DOCX sahifalar soni limitdan (${maxPages}) oshib ketdi.`);
    }
    return { pages, totalPages: pages.length };
  }

  // PDF extraction via unpdf
  const { extractText } = await import("unpdf");
  const uint8 = new Uint8Array(buffer);
  const extracted = await extractText(uint8, { mergePages: false });
  const rawPages = Array.isArray(extracted.text)
    ? extracted.text
    : [String(extracted.text ?? "")];

  const totalPages = extracted.totalPages || rawPages.length;
  if (totalPages > maxPages) {
    throw new Error(`PDF sahifalar soni (${totalPages}) ruxsat etilgan limitdan (${maxPages}) katta.`);
  }

  const pages: ParsedPageText[] = rawPages
    .map((p, idx) => ({ pageNumber: idx + 1, text: String(p ?? "").trim() }))
    .filter((p) => p.text.length > 0);

  return { pages, totalPages };
}

export interface DocumentStructureSummary {
  detectedTitle: string;
  topics: string[];
  chapters: string[];
  articles: string[];
  keyTerms: string[];
  importantDates: string[];
}

export function analyzeDocumentStructure(
  fallbackTitle: string,
  pages: ParsedPageText[]
): DocumentStructureSummary {
  const fullText = pages.map((p) => p.text).join("\n");
  const lines = fullText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const detectedTitle = lines[0]?.slice(0, 140) || fallbackTitle;

  const chapters = Array.from(
    new Set(
      lines
        .filter((l) => /^(?:[IVXLC]+|\d+)\s*[-.]?\s*(?:bob|bo['‘’]?lim|fasl)/i.test(l))
        .map((l) => l.slice(0, 120))
    )
  ).slice(0, 30);

  const articles = Array.from(
    new Set(
      (fullText.match(/\b\d+(?:-\d+)?\s*-?\s*modda\b/gi) ?? []).map((m) =>
        m.replace(/\s+/g, " ").trim()
      )
    )
  ).slice(0, 50);

  const importantDates = Array.from(
    new Set(
      fullText.match(/\b\d{4}\s*-?\s*yil(?:\s+\d{1,2}\s*-\s*[a-zA-Z'‘’]+)?|\b\d{2}\.\d{2}\.\d{4}\b/gi) ?? []
    )
  ).slice(0, 30);

  const topics = chapters.length > 0
    ? chapters
    : lines
        .filter((l) => l.length > 10 && l.length < 90 && /^[A-ZА-ЯO'G'ShCh]/.test(l))
        .slice(0, 10);

  const wordFreq = new Map<string, number>();
  const words = fullText.toLowerCase().match(/[a-z'‘’]{5,}/gi) ?? [];
  const stopWords = new Set(["bilan", "uchun", "hamda", "qilish", "haqida", "asosida", "tomonidan", "modda", "bo'yicha"]);
  for (const w of words) {
    if (stopWords.has(w)) continue;
    wordFreq.set(w, (wordFreq.get(w) ?? 0) + 1);
  }
  const keyTerms = Array.from(wordFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([w]) => w);

  return {
    detectedTitle,
    topics,
    chapters,
    articles,
    keyTerms,
    importantDates,
  };
}

export interface DocumentChunkDraft {
  chunkIndex: number;
  content: string;
  pageNumber: number;
  chapterTitle: string | null;
  articleRef: string | null;
  tokenCount: number;
}

export function chunkDocumentPages(
  pages: ParsedPageText[],
  maxChunkChars = 1100,
  overlapChars = 150
): DocumentChunkDraft[] {
  const chunks: DocumentChunkDraft[] = [];
  let activeChapter: string | null = null;

  for (const page of pages) {
    const cleanPage = sanitizeDocumentTextForAI(page.text);
    const chapterMatch = cleanPage.match(/^.*(?:bob|bo['‘’]?lim|fasl).*$/im);
    if (chapterMatch) {
      activeChapter = chapterMatch[0].trim().slice(0, 120);
    }

    let cursor = 0;
    while (cursor < cleanPage.length) {
      const slice = cleanPage.slice(cursor, cursor + maxChunkChars).trim();
      if (slice.length > 0) {
        const articleMatch = slice.match(/\b\d+(?:-\d+)?\s*-?\s*modda\b/i);
        chunks.push({
          chunkIndex: chunks.length,
          content: slice,
          pageNumber: page.pageNumber,
          chapterTitle: activeChapter,
          articleRef: articleMatch ? articleMatch[0] : null,
          tokenCount: Math.ceil(slice.length / 4),
        });
      }
      if (cursor + maxChunkChars >= cleanPage.length) break;
      cursor += maxChunkChars - overlapChars;
    }
  }

  return chunks;
}

export interface RetrievableChunk {
  id: string;
  chunkIndex: number;
  content: string;
  pageNumber: number | null;
  chapterTitle: string | null;
  articleRef: string | null;
}

export function rankRelevantChunks(
  query: string,
  chunks: RetrievableChunk[],
  topK = 5
): Array<RetrievableChunk & { relevanceScore: number }> {
  const terms = query
    .toLowerCase()
    .split(/[^a-zA-Z0-9'‘’]+/)
    .filter((t) => t.length >= 2);

  if (terms.length === 0) {
    return chunks.slice(0, topK).map((c) => ({ ...c, relevanceScore: 0 }));
  }

  const scored = chunks.map((chunk) => {
    const hay = `${chunk.chapterTitle ?? ""} ${chunk.articleRef ?? ""} ${chunk.content}`.toLowerCase();
    let score = 0;
    for (const term of terms) {
      if (hay.includes(term)) {
        score += 1;
        if ((chunk.articleRef ?? "").toLowerCase().includes(term)) score += 2;
        if ((chunk.chapterTitle ?? "").toLowerCase().includes(term)) score += 1.5;
      }
    }
    const normalized = Number((score / Math.max(terms.length, 1)).toFixed(3));
    return { ...chunk, relevanceScore: normalized };
  });

  return scored
    .filter((s) => s.relevanceScore > 0)
    .sort((a, b) => b.relevanceScore - a.relevanceScore)
    .slice(0, topK);
}
