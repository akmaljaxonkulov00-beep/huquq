"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Send, Trash2 } from "lucide-react";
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
import { formatUzDateTime } from "@/lib/utils";

interface SessionItem {
  id: string;
  title: string;
  mode: "lesson" | "qa" | "test" | "exam";
  status: string;
  awaiting_answer: boolean;
  weak_topics: string[];
  updated_at: string;
  uploaded_documents?: {
    id: string;
    title: string;
    page_count?: number;
    document_analysis?: Array<{
      topics: string[];
      articles: string[];
      key_terms: string[];
      important_dates: string[];
    }>;
  };
}

interface MessageItem {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  evaluation_verdict?: "correct" | "partial" | "incorrect" | null;
  not_found_in_material?: boolean;
  used_external_knowledge?: boolean;
  citations?: Array<{
    chunkId: string;
    pageNumber: number | null;
    articleRef: string | null;
    excerpt: string;
  }>;
  created_at: string;
}

export function AITeacherClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlSessionId = searchParams.get("sessionId");
  const { pushToast } = useToast();

  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [activeSession, setActiveSession] = useState<SessionItem | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inputText, setInputText] = useState("");
  const [action, setAction] = useState<"ask" | "answer" | "next_question" | "summarize">("ask");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [sending, setSending] = useState(false);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai-teacher/sessions");
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "AI Teacher sessiyalarini yuklab bo'lmadi.");
        return;
      }
      setSessions(json.data.sessions ?? []);
    } catch {
      setError("Server bilan bog'lanishda xato.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSessionDetail = useCallback(
    async (sessionId: string) => {
      const res = await fetch(`/api/ai-teacher/sessions/${sessionId}`);
      const json = await res.json();
      if (!res.ok || !json.ok) {
        pushToast({ kind: "error", title: "Sessiyani ochib bo'lmadi", description: json.error?.message });
        return;
      }
      setActiveSession(json.data.session);
      setMessages(json.data.messages ?? []);
      if (json.data.session?.awaiting_answer) {
        setAction("answer");
      }
    },
    [pushToast]
  );

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    if (urlSessionId) {
      void loadSessionDetail(urlSessionId);
    } else {
      setActiveSession(null);
    }
  }, [urlSessionId, loadSessionDetail]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession || !inputText.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/ai-teacher/sessions/${activeSession.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: inputText.trim(),
          action,
          difficulty,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        pushToast({ kind: "error", title: "Xabar yuborilmadi", description: json.error?.message });
        return;
      }
      setInputText("");
      await loadSessionDetail(activeSession.id);
    } finally {
      setSending(false);
    }
  };

  const handleDeleteSession = async (id: string) => {
    const res = await fetch(`/api/ai-teacher/sessions/${id}`, { method: "DELETE" });
    if (res.ok) {
      pushToast({ kind: "info", title: "Sessiya o‘chirildi" });
      if (activeSession?.id === id) {
        router.push("/ai-teacher");
      }
      await loadSessions();
    }
  };

  const docAnalysis = activeSession?.uploaded_documents?.document_analysis?.[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Teacher — Shaxsiy o‘qituvchi"
        description="Faqat yuklangan PDF, DOCX yoki TXT materialingizga tayangan holda o‘zbek tilida matnli dars, savol-javob va semantik baholash."
        breadcrumbs={[{ label: "Kabinet", href: "/dashboard" }, { label: "AI Teacher" }]}
        actions={
          <Link href="/materials">
            <Button variant="outline" size="sm">
              Materiallarimga o‘tish
            </Button>
          </Link>
        }
      />

      {loading ? <LoadingSkeleton rows={3} /> : null}
      {error ? <ErrorBanner message={error} onRetry={loadSessions} /> : null}

      {!loading && !error && !activeSession ? (
        sessions.length === 0 ? (
          <EmptyState
            title="Hali AI Teacher sessiyasi boshlanmagan"
            description="Avval 'Materiallarim' bo‘limiga PDF, DOCX yoki TXT yuklang va darsni boshlang."
            action={
              <Link href="/materials">
                <Button>Material yuklash</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {sessions.map((s) => (
              <Card key={s.id} className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[var(--text-primary)]">{s.title}</h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Rejim: {s.mode.toUpperCase()} • {formatUzDateTime(s.updated_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={() => router.push(`/ai-teacher?sessionId=${s.id}`)}
                  >
                    Davom ettirish
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label="Sessiyani o'chirish"
                    onClick={() => void handleDeleteSession(s.id)}
                  >
                    <Trash2 className="h-4 w-4 text-rose-600" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : null}

      {activeSession ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <Card className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  {activeSession.title}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Material: {activeSession.uploaded_documents?.title} • Rejim:{" "}
                  {activeSession.mode.toUpperCase()}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => router.push("/ai-teacher")}
              >
                Sessiyalar ro‘yxati
              </Button>
            </Card>

            <Card className="space-y-4">
              <div className="max-h-[480px] space-y-3 overflow-y-auto pr-1">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-2xl p-4 text-sm ${
                      m.role === "user"
                        ? "ml-auto max-w-[85%] bg-[#102A43] text-white dark:bg-blue-600"
                        : "mr-auto max-w-[92%] border border-[var(--border-subtle)] bg-[var(--bg-muted)] text-[var(--text-primary)]"
                    }`}
                  >
                    <div className="mb-1.5 flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold opacity-80">
                        {m.role === "user" ? "Siz" : "AI Teacher"}
                      </span>
                      {m.evaluation_verdict ? (
                        <StatusBadge
                          tone={
                            m.evaluation_verdict === "correct"
                              ? "success"
                              : m.evaluation_verdict === "partial"
                                ? "warning"
                                : "danger"
                          }
                          label={
                            m.evaluation_verdict === "correct"
                              ? "To'g'ri"
                              : m.evaluation_verdict === "partial"
                                ? "Qisman to'g'ri"
                                : "Noto'g'ri"
                          }
                        />
                      ) : null}
                      {m.not_found_in_material ? (
                        <StatusBadge tone="warning" label="Materialda topilmadi" />
                      ) : null}
                    </div>
                    <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>

                    {m.citations && m.citations.length > 0 ? (
                      <div className="mt-3 space-y-1 border-t border-[var(--border-subtle)] pt-2 text-xs text-[var(--text-secondary)]">
                        <p className="font-semibold text-[var(--text-primary)]">Manbalar:</p>
                        {m.citations.map((c, idx) => (
                          <p key={idx}>
                            • {c.pageNumber ? `${c.pageNumber}-sahifa` : "Sahifa"}{" "}
                            {c.articleRef ? `(${c.articleRef})` : ""}: “{c.excerpt}”
                          </p>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>

              <form onSubmit={handleSend} className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
                <div className="flex flex-wrap gap-3">
                  <select
                    aria-label="Harakat turi"
                    value={action}
                    onChange={(e) =>
                      setAction(e.target.value as "ask" | "answer" | "next_question" | "summarize")
                    }
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-medium"
                  >
                    <option value="ask">Material bo‘yicha savol berish</option>
                    <option value="answer">O‘qituvchi savoliga javob berish (Semantik baho)</option>
                    <option value="next_question" disabled={activeSession.awaiting_answer}>
                      Keyingi savol so‘rash{activeSession.awaiting_answer ? " (avval javob bering)" : ""}
                    </option>
                    <option value="summarize">Sessiya xulosasini olish</option>
                  </select>
                  <select
                    aria-label="Qiyinlik"
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as "easy" | "medium" | "hard")}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-medium"
                  >
                    <option value="easy">Oson</option>
                    <option value="medium">O‘rta</option>
                    <option value="hard">Murakkab</option>
                  </select>
                </div>

                <div className="flex gap-2">
                  <textarea
                    rows={2}
                    required
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder={
                      action === "answer"
                        ? "Savolga o'z so'zlaringiz bilan javob yozing..."
                        : "Material bo'yicha savolingizni kiriting..."
                    }
                    className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2 text-sm"
                  />
                  <Button type="submit" disabled={sending || !inputText.trim()}>
                    <Send className="h-4 w-4" />
                    <span>{sending ? "Yuborilmoqda..." : "Yuborish"}</span>
                  </Button>
                </div>
              </form>
            </Card>
          </div>

          <div className="space-y-4 lg:col-span-4">
            <Card>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                Hujjat tuzilmasi
              </h3>
              {docAnalysis ? (
                <div className="mt-3 space-y-3 text-xs text-[var(--text-secondary)]">
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">Mavzular:</p>
                    <p className="mt-1">
                      {docAnalysis.topics?.length
                        ? docAnalysis.topics.slice(0, 6).join(" • ")
                        : "Aniqlanmagan"}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">Moddalar:</p>
                    <p className="mt-1">
                      {docAnalysis.articles?.length
                        ? docAnalysis.articles.slice(0, 8).join(", ")
                        : "Ajratilmadi"}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">Asosiy atamalar:</p>
                    <p className="mt-1">
                      {docAnalysis.key_terms?.length
                        ? docAnalysis.key_terms.slice(0, 8).join(", ")
                        : "Yo'q"}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-xs text-[var(--text-secondary)]">Tuzilma mavjud emas.</p>
              )}
            </Card>

            <Card>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                Zaif mavzular (ushbu sessiya)
              </h3>
              {activeSession.weak_topics?.length ? (
                <ul className="mt-2 space-y-1.5 text-xs">
                  {activeSession.weak_topics.map((wt) => (
                    <li key={wt} className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
                      {wt}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-[var(--text-secondary)]">
                  Hozircha zaif mavzular qayd etilmagan.
                </p>
              )}
            </Card>
          </div>
        </div>
      ) : null}
    </div>
  );
}
