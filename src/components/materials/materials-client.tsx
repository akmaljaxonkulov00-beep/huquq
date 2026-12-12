"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FileUp, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
} from "@/components/ui/primitives";
import { useToast } from "@/components/providers/toast-provider";
import { formatUzDate } from "@/lib/utils";

interface UploadedDoc {
  id: string;
  title: string;
  original_filename: string;
  file_extension: string;
  file_size_bytes: number;
  page_count: number | null;
  status: string;
  parse_error: string | null;
  created_at: string;
  document_analysis?: Array<{
    detected_title: string;
    summary: string;
    topics: string[];
    articles: string[];
    key_terms: string[];
    important_dates: string[];
  }>;
}

export function MaterialsClient() {
  const router = useRouter();
  const { pushToast } = useToast();
  const [docs, setDocs] = useState<UploadedDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/documents");
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Materiallarni yuklab bo'lmadi.");
        return;
      }
      setDocs(json.data.documents ?? []);
    } catch {
      setError("Server bilan bog'lanishda xatolik.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      pushToast({ kind: "error", title: "Faylni tanlang" });
      return;
    }

    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      if (title.trim()) form.append("title", title.trim());

      const res = await fetch("/api/documents", { method: "POST", body: form });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        pushToast({ kind: "error", title: "Yuklash xatosi", description: json.error?.message });
        return;
      }
      pushToast({
        kind: "success",
        title: "Material tahlil qilindi",
        description: `${json.data.totalPages} sahifa, ${json.data.chunkCount} ta bo'lak indekslangandi.`,
      });
      setTitle("");
      setFile(null);
      await load();
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/documents/${id}`, { method: "DELETE" });
    if (res.ok) {
      pushToast({ kind: "info", title: "Material o'chirildi" });
      await load();
    }
  };

  const startSession = async (documentId: string, mode: "lesson" | "qa" | "test" | "exam") => {
    const res = await fetch("/api/ai-teacher/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentId, mode }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      pushToast({ kind: "error", title: "Sessiya ochilmadi", description: json.error?.message });
      return;
    }
    router.push(`/ai-teacher?sessionId=${json.data.session.id}`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Materiallarim"
        description="PDF, DOCX yoki TXT formatdagi darslik va konspektlaringizni yuklang. Har bir fayl shaxsiy private omborda saqlanadi."
        breadcrumbs={[{ label: "Kabinet", href: "/dashboard" }, { label: "Materiallarim" }]}
      />

      <Card>
        <h2 className="text-base font-bold text-[var(--text-primary)]">
          Yangi o‘quv materialini yuklash
        </h2>
        <form onSubmit={handleUpload} className="mt-4 grid gap-4 sm:grid-cols-3 sm:items-end">
          <div>
            <label htmlFor="doc-title" className="block text-sm font-medium">
              Material nomi (ixtiyoriy)
            </label>
            <input
              id="doc-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Masalan: Fuqarolik huquqi 1-bob"
              className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="doc-file" className="block text-sm font-medium">
              Fayl (PDF, DOCX, TXT • max 10 MB)
            </label>
            <input
              id="doc-file"
              type="file"
              accept=".pdf,.docx,.txt"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-sm"
            />
          </div>
          <Button type="submit" disabled={uploading || !file}>
            <FileUp className="h-4 w-4" />
            <span>{uploading ? "Tahlil qilinmoqda..." : "Yuklash va tahlil qilish"}</span>
          </Button>
        </form>
      </Card>

      {loading ? <LoadingSkeleton rows={3} /> : null}
      {error ? <ErrorBanner message={error} onRetry={load} /> : null}

      {!loading && !error && docs.length === 0 ? (
        <EmptyState
          title="Yuklangan materiallar yo‘q"
          description="Yuqoridagi forma orqali PDF, DOCX yoki TXT fayl yuklab AI Teacher bilan ishlashni boshlang."
        />
      ) : null}

      {!loading && !error && docs.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {docs.map((doc) => {
            const analysis = doc.document_analysis?.[0];
            return (
              <Card key={doc.id} className="flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-[var(--text-primary)]">
                        {doc.title}
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {doc.original_filename} • {Math.round(doc.file_size_bytes / 1024)} KB •{" "}
                        {doc.page_count ? `${doc.page_count} sahifa` : "Sahifa aniqlanmagan"} •{" "}
                        {formatUzDate(doc.created_at)}
                      </p>
                    </div>
                    <StatusBadge
                      tone={
                        doc.status === "ready"
                          ? "success"
                          : doc.status === "failed"
                            ? "danger"
                            : "warning"
                      }
                      label={
                        doc.status === "ready"
                          ? "Tayyor"
                          : doc.status === "failed"
                            ? "Xato"
                            : "Jarayonda"
                      }
                    />
                  </div>

                  {doc.parse_error ? (
                    <p className="mt-2 text-xs text-rose-600">{doc.parse_error}</p>
                  ) : null}

                  {analysis ? (
                    <div className="mt-3 space-y-1.5 rounded-xl bg-[var(--bg-muted)] p-3 text-xs text-[var(--text-secondary)]">
                      <p className="font-medium text-[var(--text-primary)]">{analysis.summary}</p>
                      {analysis.topics?.length ? (
                        <p>
                          <strong>Mavzular:</strong> {analysis.topics.slice(0, 4).join(", ")}
                        </p>
                      ) : null}
                      {analysis.articles?.length ? (
                        <p>
                          <strong>Aniqlangan moddalar:</strong>{" "}
                          {analysis.articles.slice(0, 5).join(", ")}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      disabled={doc.status !== "ready"}
                      onClick={() => void startSession(doc.id, "lesson")}
                    >
                      Dars boshlash
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={doc.status !== "ready"}
                      onClick={() => void startSession(doc.id, "qa")}
                    >
                      Savol-javob
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={doc.status !== "ready"}
                      onClick={() => void startSession(doc.id, "test")}
                    >
                      Test rejimi
                    </Button>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label="Materialni o'chirish"
                    onClick={() => void handleDelete(doc.id)}
                  >
                    <Trash2 className="h-4 w-4 text-rose-600" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
