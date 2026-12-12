"use client";

import React, { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
} from "@/components/ui/primitives";
import { formatUzDate } from "@/lib/utils";

interface LegalDoc {
  id: string;
  title: string;
  doc_number: string | null;
  category: string;
  source_name: string;
  official_url: string | null;
  adopted_date: string | null;
  effective_date: string | null;
  last_checked_at: string | null;
  monitoring_mode: "manual_admin_import" | "official_api";
  is_demo: boolean;
  legal_document_versions?: Array<{
    id: string;
    version_label: string;
    effective_date: string | null;
    summary: string;
    created_at: string;
  }>;
  legal_changes?: Array<{
    id: string;
    article_number: string;
    old_text: string;
    new_text: string;
    explanation: string;
  }>;
}

interface DiffPayload {
  oldVersionLabel: string;
  newVersionLabel: string;
  lines: Array<{ type: "unchanged" | "removed" | "added"; text: string }>;
}

export function LegalTrackerClient() {
  const [docs, setDocs] = useState<LegalDoc[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [diff, setDiff] = useState<DiffPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async (docId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const url = docId ? `/api/legal?docId=${encodeURIComponent(docId)}` : "/api/legal";
      const res = await fetch(url);
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Qonunchilik hujjatlarini yuklab bo'lmadi.");
        return;
      }
      const list = json.data.documents ?? [];
      setDocs(list);
      setDiff(json.data.versionDiff ?? null);
      if (!docId && list.length > 0) {
        setSelectedDocId(list[0].id);
      }
    } catch {
      setError("Tarmoq xatosi.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const selectedDoc = docs.find((d) => d.id === selectedDocId) ?? docs[0] ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Legal Tracker — Qonunchilikdagi o‘zgarishlar"
        description="Rasmiy manbalar asosida kiritilgan qonun hujjatlari, versiyalar taqqoslashi va o‘zgargan moddalar."
        breadcrumbs={[{ label: "Kabinet", href: "/dashboard" }, { label: "Legal Tracker" }]}
      />

      {loading ? <LoadingSkeleton rows={3} /> : null}
      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      {!loading && !error && docs.length === 0 ? (
        <EmptyState
          title="Hozircha qonun hujjatlari kiritilmagan"
          description="Administrator admin panel orqali rasmiy qonunchilik hujjati va versiyalarini import qilgandan so‘ng bu yerda ko‘rinadi."
        />
      ) : null}

      {!loading && !error && docs.length > 0 ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-4">
            {docs.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => {
                  setSelectedDocId(doc.id);
                  void load(doc.id);
                }}
                className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                  selectedDoc?.id === doc.id
                    ? "border-[#102A43] bg-[var(--bg-surface)] dark:border-blue-500"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StatusBadge tone="neutral" label={doc.category} />
                  <StatusBadge
                    tone={doc.monitoring_mode === "official_api" ? "success" : "warning"}
                    label={
                      doc.monitoring_mode === "official_api"
                        ? "Rasmiy API"
                        : "Admin importi"
                    }
                  />
                </div>
                <p className="mt-2 text-sm font-bold text-[var(--text-primary)]">{doc.title}</p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Tekshirilgan: {formatUzDate(doc.last_checked_at)}
                </p>
              </button>
            ))}
          </div>

          <div className="space-y-4 lg:col-span-8">
            {selectedDoc ? (
              <Card className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-[var(--text-primary)]">
                      {selectedDoc.title}
                    </h2>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      Manba: {selectedDoc.source_name} • Qabul sanasi:{" "}
                      {formatUzDate(selectedDoc.adopted_date)} • Kuchga kirishi:{" "}
                      {formatUzDate(selectedDoc.effective_date)}
                    </p>
                  </div>
                  {selectedDoc.official_url ? (
                    <a
                      href={selectedDoc.official_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button variant="outline" size="sm">
                        <span>Rasmiy manba</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                    </a>
                  ) : null}
                </div>

                {selectedDoc.monitoring_mode === "manual_admin_import" ? (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-100">
                    Avtomatik API monitoringi ulanmagan: ushbu hujjat admin importi orqali yangilanadi (oxirgi tekshiruv: {formatUzDate(selectedDoc.last_checked_at)}).
                  </div>
                ) : null}

                <div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    O‘zgargan moddalar ({selectedDoc.legal_changes?.length ?? 0})
                  </h3>
                  {!selectedDoc.legal_changes?.length ? (
                    <p className="mt-2 text-xs text-[var(--text-secondary)]">
                      Hozircha ushbu hujjat bo‘yicha moddalar o‘zgarishi qayd etilmagan.
                    </p>
                  ) : (
                    <div className="mt-2 space-y-3">
                      {selectedDoc.legal_changes.map((chg) => (
                        <div
                          key={chg.id}
                          className="rounded-xl border border-[var(--border-subtle)] p-3 text-xs"
                        >
                          <p className="font-bold text-[var(--text-primary)]">{chg.article_number}</p>
                          <p className="mt-1 text-[var(--text-secondary)]">{chg.explanation}</p>
                          {chg.old_text ? (
                            <p className="mt-2 rounded bg-rose-50 p-2 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200">
                              <strong>Eski matn:</strong> {chg.old_text}
                            </p>
                          ) : null}
                          {chg.new_text ? (
                            <p className="mt-1.5 rounded bg-emerald-50 p-2 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
                              <strong>Yangi matn:</strong> {chg.new_text}
                            </p>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {diff ? (
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      Versiya farqlari: {diff.oldVersionLabel} → {diff.newVersionLabel}
                    </h3>
                    <div className="mt-2 max-h-64 overflow-y-auto rounded-xl border border-[var(--border-subtle)] p-3 font-mono text-xs">
                      {diff.lines.map((line, i) => (
                        <div
                          key={i}
                          className={
                            line.type === "added"
                              ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
                              : line.type === "removed"
                                ? "bg-rose-50 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200"
                                : "text-[var(--text-secondary)]"
                          }
                        >
                          {line.type === "added" ? "+ " : line.type === "removed" ? "- " : "  "}
                          {line.text}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </Card>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
